import { Riffy } from 'riffy';
import config from './config.js';
import log from './console.js';
import { getDb } from '../database/index.js';
import emojis from './emoji.js';

const RECONNECT_DELAYS = [1000, 3000, 7000, 15000, 30000];
const MAX_RECONNECT_ATTEMPTS = 5;
const DEFAULT_VOLUME = 60;
const DEFAULT_SEARCH = 'ytmsearch';

const QUALITY_EQ = [
  { band: 0, gain: 0.0 },
  { band: 1, gain: 0.05 },
  { band: 2, gain: 0.1 },
  { band: 3, gain: 0.05 },
  { band: 4, gain: -0.05 },
  { band: 5, gain: -0.1 },
  { band: 6, gain: -0.05 },
  { band: 7, gain: 0.0 },
  { band: 8, gain: 0.05 },
  { band: 9, gain: 0.1 },
  { band: 10, gain: 0.15 },
  { band: 11, gain: 0.1 },
  { band: 12, gain: 0.05 },
  { band: 13, gain: 0.0 },
  { band: 14, gain: -0.05 },
];

let reconnectAttempts = new Map();

export function setupRiffy(client) {
  const nodes = config.lavalink.map((n, i) => ({
    ...n,
    name: n.name || `Node ${i + 1}`,
    resumeKey: `neonix-${client.user?.id || 'default'}`,
    resumeTimeout: 300,
  }));

  client.riffy = new Riffy(client, nodes, {
    send: (payload) => {
      const guild = client.guilds.cache.get(payload.d.guild_id);
      if (guild) guild.shard.send(payload);
    },
    defaultSearchPlatform: DEFAULT_SEARCH,
    restVersion: 'v4',
  });

  client.on('raw', (d) => {
    if (!d.t) return;
    if (!['VOICE_STATE_UPDATE', 'VOICE_SERVER_UPDATE'].includes(d.t)) return;
    client.riffy.updateVoiceState(d);
  });

  client.riffy.on('nodeConnect', (node) => {
    const key = node.name || node.host;
    reconnectAttempts.delete(key);
    log.music(`Node "${node.name}" connected`);

    if (client.riffy.players.size > 0) {
      for (const [, player] of client.riffy.players) {
        if (!player.playing && !player.paused && player.queue.length > 0) {
          try { player.play(); } catch {}
        }
      }
    }
  });

  client.riffy.on('nodeDisconnect', (node, reason) => {
    log.warn(`Node "${node.name}" disconnected: ${reason || 'unknown'}`);
    attemptNodeReconnect(client, node);
  });

  client.riffy.on('nodeReconnect', (node) => {
    log.music(`Node "${node.name}" reconnecting...`);
  });

  client.riffy.on('nodeError', (node, error) => {
    const name = node?.name || node?.host || 'Unknown';
    log.error(`${name}: ${error.message}`, error);
  });

  client.riffy.on('trackStart', async (player, track) => {
    const channel = client.channels.cache.get(player.textChannel);
    if (!channel) return;

    if (player.volume !== DEFAULT_VOLUME) {
      player.setVolume(DEFAULT_VOLUME);
    }

    const guildDb = getDb('guilds');
    const row = guildDb.query('SELECT volume FROM guild_config WHERE guild_id = ?').get(player.guildId);
    const guildVol = row?.volume ?? DEFAULT_VOLUME;
    if (player.volume !== guildVol) player.setVolume(guildVol);

    try {
      await player.filters.setEQ(...QUALITY_EQ);
    } catch {}

    try {
      const { initializeFonts, Bloom } = await import('musicard');
      await initializeFonts();

      const timeEnd = track.info.isStream ? 'LIVE' : formatTime(track.info.length);
      const artwork = track.info.artworkUrl || track.info.thumbnail || undefined;

      const card = await Bloom({
        trackName: track.info.title || 'Unknown',
        artistName: track.info.author || 'Unknown',
        albumArt: artwork,
        timeAdjust: { timeStart: '0:00', timeEnd },
        progressBar: 0,
        volumeBar: player.volume,
      });

      await channel.send({ files: [{ attachment: card, name: 'track.png' }] });
    } catch {
      await channel.send(`**Now Playing:** ${track.info.title} — ${track.info.author} (\`${track.info.isStream ? 'LIVE' : formatTime(track.info.length)}\`)`);
    }
  });

  client.riffy.on('trackEnd', async (player, track, payload) => {
    if (payload?.reason === 'replaced') return;

    if (player.queue.length > 0) {
      applyQualityEQ(player);
    }
  });

  client.riffy.on('trackStuck', async (player, track, payload) => {
    const channel = client.channels.cache.get(player.textChannel);
    if (!channel) return;
    await channel.send({ embeds: [{ description: `${emojis.warning} Track **${track.info.title}** got stuck, skipping...`, color: 0x2B2D31 }] }).catch(() => {});
    if (player.queue.length > 0) {
      try { await player.stop(); } catch {}
    }
  });

  client.riffy.on('trackError', async (player, track, payload) => {
    const channel = client.channels.cache.get(player.textChannel);
    if (!channel) return;

    const errMsg = payload?.exception?.message || payload?.error || 'Unknown error';
    const remaining = player.queue.length;
    const note = remaining > 0 ? `\nSkipping to next track... (**${remaining}** left in queue)` : '';
    await channel.send({
      embeds: [{
        description: `${emojis.error} Failed to play **${track.info.title}**: \`${errMsg}\`${note}`,
        color: 0x2B2D31,
      }],
    }).catch(() => {});

    if (remaining > 0) {
      try { await player.stop(); } catch {}
    }
  });

  function is247(guildId) {
    try {
      const db = getDb('guilds');
      const row = db.query('SELECT stay_247 FROM guild_config WHERE guild_id = ?').get(guildId);
      return row?.stay_247 === 1;
    } catch {
      return false;
    }
  }

  client.riffy.on('queueEnd', async (player) => {
    if (player.isAutoplay) {
      try {
        await player.autoplay(player);
        applyQualityEQ(player);
      } catch {
        if (!is247(player.guildId)) player.destroy();
      }
    } else {
      if (!is247(player.guildId)) player.destroy();
    }
  });

  client.riffy.on('playerDisconnect', () => {});

  client.riffy.on('playerMove', async (player, oldChannel, newChannel) => {
    if (!newChannel) {
      if (!is247(player.guildId)) player.destroy();
      return;
    }
    player.voiceChannel = newChannel;
    if (player.paused) player.pause(player);
    setTimeout(() => {
      if (player.playing || player.paused) return;
      try {
        player.connect();
      } catch {}
    }, 1000);
  });

  return client.riffy;
}

async function attemptNodeReconnect(client, node) {
  const key = node.name || node.host;
  const attempts = reconnectAttempts.get(key) || 0;

  if (attempts >= MAX_RECONNECT_ATTEMPTS) {
    log.error(`Node "${node.name}" max reconnection attempts reached. Giving up.`);
    return;
  }

  const delay = RECONNECT_DELAYS[attempts] || RECONNECT_DELAYS[RECONNECT_DELAYS.length - 1];
  reconnectAttempts.set(key, attempts + 1);

  log.music(`Reconnecting node "${node.name}" in ${delay}ms (attempt ${attempts + 1}/${MAX_RECONNECT_ATTEMPTS})...`);

  await new Promise(r => setTimeout(r, delay));

  try {
    const nodes = config.lavalink.map((n, i) => ({
      ...n,
      name: n.name || `Node ${i + 1}`,
    }));
    const idx = nodes.findIndex(n => (n.name === node.name || n.host === node.host));
    if (idx === -1) return;

    await client.riffy.addNode(nodes[idx]);
  } catch (err) {
    log.error(`Node "${node.name}" reconnect failed: ${err.message}`);
    attemptNodeReconnect(client, node);
  }
}

async function applyQualityEQ(player) {
  try {
    await player.filters.setEQ(...QUALITY_EQ);
  } catch {}
}

export function formatTime(ms) {
  if (!ms || isNaN(ms)) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const secStr = String(secs).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${secStr}`;
  return `${mins}:${secStr}`;
}
