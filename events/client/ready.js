import { Events, ActivityType } from 'discord.js';
import { getDb, initDefaultTables } from '../../database/index.js';
import config from '../../util/config.js';
import log from '../../util/console.js';

export const name = Events.ClientReady;
export const once = true;

export async function execute(client) {
  log.ready(`Logged in as ${client.user.tag}`);

  const statuses = [
    { name: `${config.initialPrefix}help`, type: ActivityType.Listening },
    { name: `${client.guilds.cache.size} servers`, type: ActivityType.Watching },
    { name: `${client.guilds.cache.reduce((a, g) => a + g.memberCount, 0)} users`, type: ActivityType.Watching },
    { name: 'music 24/7', type: ActivityType.Playing },
    { name: 'discord', type: ActivityType.Competing },
  ];

  let i = 0;
  const update = () => {
    const s = statuses[i % statuses.length];
    client.user.setPresence({ activities: [{ name: s.name, type: s.type }], status: 'online' });
    i++;
  };
  update();
  setInterval(update, 30000);

  initDefaultTables('guilds', [
    `CREATE TABLE IF NOT EXISTS guild_config (
      guild_id TEXT PRIMARY KEY,
      prefix TEXT DEFAULT '!',
      volume INTEGER DEFAULT 50,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
  ]);

  initDefaultTables('music', [
    `CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
  ]);

  initDefaultTables('afk', [
    `CREATE TABLE IF NOT EXISTS afk_users (
      user_id TEXT NOT NULL,
      guild_id TEXT,
      reason TEXT NOT NULL DEFAULT 'AFK',
      scope TEXT NOT NULL DEFAULT 'server',
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, guild_id)
    )`,
  ]);

  initDefaultTables('moderation', [
    `CREATE TABLE IF NOT EXISTS guild_roles (
      guild_id TEXT NOT NULL,
      type TEXT NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, type, role_id)
    )`,
    `CREATE TABLE IF NOT EXISTS warns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      moderator_id TEXT NOT NULL,
      reason TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
  ]);

  initDefaultTables('media', [
    `CREATE TABLE IF NOT EXISTS media_channels (
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, channel_id)
    )`,
    `CREATE TABLE IF NOT EXISTS media_bypass (
      guild_id TEXT NOT NULL,
      target_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'role',
      PRIMARY KEY (guild_id, target_id)
    )`,
  ]);

  const gc = getDb('guilds');
  try { gc.run('ALTER TABLE guild_config ADD COLUMN modlimit_admin INTEGER'); } catch {}
  try { gc.run('ALTER TABLE guild_config ADD COLUMN modlimit_mod INTEGER'); } catch {}
  try { gc.run('ALTER TABLE guild_config ADD COLUMN stay_247 INTEGER DEFAULT 0'); } catch {}

  initDefaultTables('automod', [
    `CREATE TABLE IF NOT EXISTS automod_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      rule_name TEXT NOT NULL,
      content TEXT,
      enabled INTEGER DEFAULT 1,
      custom_message TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(guild_id, rule_type, content)
    )`,
    `CREATE TABLE IF NOT EXISTS automod_whitelist (
      guild_id TEXT NOT NULL,
      target_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'role',
      PRIMARY KEY (guild_id, target_id)
    )`,
    `CREATE TABLE IF NOT EXISTS automod_link_whitelist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      UNIQUE(guild_id, domain)
    )`,
    `CREATE TABLE IF NOT EXISTS automod_link_bypass_roles (
      guild_id TEXT NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, role_id)
    )`,
    `CREATE TABLE IF NOT EXISTS automod_rule_exceptions (
      guild_id TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'role',
      PRIMARY KEY (guild_id, rule_type, target_id)
    )`,
    `CREATE TABLE IF NOT EXISTS automod_actions (
      guild_id TEXT NOT NULL,
      rule_type TEXT NOT NULL,
      action_type TEXT NOT NULL,
      action_value TEXT,
      PRIMARY KEY (guild_id, rule_type, action_type)
    )`,
  ]);

  // Migrate automod_rules to add custom_message if missing
  const amDb = getDb('automod');
  try { amDb.run('ALTER TABLE automod_rules ADD COLUMN custom_message TEXT'); } catch {}

  initDefaultTables('extra', [
    `CREATE TABLE IF NOT EXISTS invc_roles (
      guild_id TEXT PRIMARY KEY,
      role_id TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS autoresponder (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      trigger TEXT NOT NULL,
      response TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
  ]);

  initDefaultTables('noprefix', [
    `CREATE TABLE IF NOT EXISTS nop_users (
      user_id TEXT PRIMARY KEY,
      added_by TEXT NOT NULL,
      expires_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
  ]);

  initDefaultTables('modmail', [
    `CREATE TABLE IF NOT EXISTS modmail_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      log_channel_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS modmail_roles (
      guild_id TEXT NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, role_id)
    )`,
    `CREATE TABLE IF NOT EXISTS modmail_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      thread_id TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      message TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS modmail_blocked (
      guild_id TEXT NOT NULL,
      target_id TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'user',
      PRIMARY KEY (guild_id, target_id)
    )`,
  ]);

  initDefaultTables('playlists', [
    `CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      user_id TEXT NOT NULL,
      guild_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(name, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS playlist_tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      playlist_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT 'Unknown',
      uri TEXT NOT NULL,
      identifier TEXT DEFAULT '',
      duration INTEGER DEFAULT 0,
      added_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE
    )`,
  ]);

  initDefaultTables('starboard', [
    `CREATE TABLE IF NOT EXISTS starboard_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT,
      emoji TEXT DEFAULT '⭐',
      threshold INTEGER DEFAULT 3,
      color TEXT DEFAULT '#FFD700',
      self_star INTEGER DEFAULT 0,
      jump_url INTEGER DEFAULT 1,
      timestamp INTEGER DEFAULT 1,
      attachments INTEGER DEFAULT 1,
      locked INTEGER DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS starboard_messages (
      guild_id TEXT NOT NULL,
      original_msg_id TEXT NOT NULL,
      starboard_msg_id TEXT,
      channel_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      star_count INTEGER DEFAULT 0,
      PRIMARY KEY (guild_id, original_msg_id)
    )`,
    `CREATE TABLE IF NOT EXISTS starboard_ignored (
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, channel_id)
    )`,
  ]);

  initDefaultTables('voicemaster', [
    `CREATE TABLE IF NOT EXISTS vm_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      category_id TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS vm_channels (
      channel_id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      owner_id TEXT NOT NULL
    )`,
  ]);

   if (client.riffy) {
     client.riffy.init(client.user.id);
     log.music('Waiting for Lavalink node...');
     for (let i = 0; i < 15; i++) {
       if (client.riffy.leastUsedNodes.length > 0) break;
       await new Promise(r => setTimeout(r, 2000));
     }
     if (client.riffy.leastUsedNodes.length > 0) {
       log.music('Node connected');
     } else {
       log.warn('No Lavalink node connected after 30s');
     }
   }

   // Initialize giveaway tables
   initDefaultTables('giveaways', [
     `CREATE TABLE IF NOT EXISTS giveaways (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       guild_id TEXT NOT NULL,
       channel_id TEXT NOT NULL,
       message_id TEXT NOT NULL,
       prize TEXT NOT NULL,
       winners INTEGER DEFAULT 1,
       ends_at TEXT NOT NULL,
       host_id TEXT NOT NULL,
       ended INTEGER DEFAULT 0,
       required_role TEXT,
       bypass_role TEXT,
       image_url TEXT,
       created_at TEXT DEFAULT (datetime('now'))
     )`,
     `CREATE TABLE IF NOT EXISTS giveaway_entries (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       message_id TEXT NOT NULL,
       user_id TEXT NOT NULL,
       guild_id TEXT NOT NULL,
       entered_at TEXT DEFAULT (datetime('now')),
       UNIQUE(message_id, user_id)
     )`,
   ]);

   if (!client.snipeCache) client.snipeCache = new Map();

   // Giveaway system initialization
   const gDb = getDb('giveaways');
   setInterval(async () => {
     const expired = gDb.query(
       "SELECT * FROM giveaways WHERE ended = 0 AND datetime(ends_at) <= datetime('now')"
     ).all();

     for (const g of expired) {
       const guild = client.guilds.cache.get(g.guild_id);
       if (!guild) continue;

       const channel = guild.channels.cache.get(g.channel_id);
       if (!channel) continue;

       let msg;
       try {
         msg = await channel.messages.fetch(g.message_id);
      } catch {
        gDb.run('UPDATE giveaways SET ended = 1 WHERE id = ?', [g.id]);
        // Clean up entries for this giveaway
        gDb.run('DELETE FROM giveaway_entries WHERE message_id = ?', [g.message_id]);
        continue;
      }

       // Get button entries from database instead of reactions
       const buttonEntries = gDb.query('SELECT user_id FROM giveaway_entries WHERE message_id = ?').all(g.message_id);
       let rawEntries = buttonEntries.map(e => e.user_id);

       let entries = rawEntries;
       if (g.required_role) {
         await guild.members.fetch();
         entries = rawEntries.filter(id => {
           const m = guild.members.cache.get(id);
           // Include members with required role OR members with bypass role
           if (!m) return false;
           const hasRequired = m.roles.cache.has(g.required_role);
           const hasBypass = g.bypass_role ? m.roles.cache.has(g.bypass_role) : false;
           return hasRequired || hasBypass;
         });
       } else if (g.bypass_role) {
         // If only bypass role is set (no required role), bypass role holders can enter
         await guild.members.fetch();
         entries = rawEntries.filter(id => {
           const m = guild.members.cache.get(id);
           return m && m.roles.cache.has(g.bypass_role);
         });
       }

       const winnerCount = Math.min(g.winners, entries.length);
       const picked = [];

       if (winnerCount > 0) {
         const shuffled = [...entries].sort(() => Math.random() - 0.5);
         for (let i = 0; i < winnerCount; i++) {
           picked.push(shuffled[i]);
         }
       }

       gDb.run('UPDATE giveaways SET ended = 1 WHERE id = ?', [g.id]);

       if (!picked.length) {
         await channel.send(`${g.host_id ? `<@${g.host_id}> ` : ''}**Giveaway Ended — ${g.prize}**\nNo valid entries.`);
         continue;
       }

       const winnerMentions = picked.map(id => `<@${id}>`).join(' ');
       await channel.send(
         `${winnerMentions}\n**Giveaway Ended!** You won **${g.prize}**! (<@${g.host_id}>)`
       );

       try { await msg.edit({ embeds: [] }); } catch {}
     }
   }, 30000);

   const { sendLog, makeEmbed } = await import('../../util/logger.js');
  await sendLog([makeEmbed({
    color: 0x57F287,
    title: 'Bot Online',
    description: `**${client.user.tag}** started successfully`,
    fields: [
      { name: 'Servers', value: `${client.guilds.cache.size}`, inline: true },
      { name: 'Shards', value: `${client.ws.shards.size}`, inline: true },
    ],
  })]);

}
