import { reply } from '../../../util/components.js';
import emojis from '../../../util/emoji.js';
import { formatTime } from '../../../util/riffy.js';

export const name = 'queue';
export const aliases = ['q'];
export const description = 'Show the current music queue';
export const usage = 'queue';

export async function execute(message) {
  if (!message.client.riffy) {
    await reply(message, `${emojis.error} Music system is not connected.`);
    return;
  }
  const player = message.client.riffy.players.get(message.guild.id);
  if (!player) {
    await reply(message, `${emojis.error} No music is playing.`);
    return;
  }

  const current = player.current;
  const tracks = player.queue;

  if (!current && !tracks.length) {
    await reply(message, `${emojis.info} Queue is empty.`);
    return;
  }

  const lines = [];

  if (current) {
    lines.push(
      `${emojis.play} **Now Playing:** ${current.info.title} — ${current.info.author} (\`${formatTime(player.position)} / ${formatTime(current.info.length)}\`)`
    );
  }

  if (tracks.length) {
    const slice = tracks.slice(0, 10);
    slice.forEach((t, i) => {
      lines.push(`**${i + 1}.** ${t.info.title} — ${t.info.author} (\`${formatTime(t.info.length)}\`)`);
    });
    if (tracks.length > 10) {
      lines.push(`*...and ${tracks.length - 10} more tracks*`);
    }
  }

  lines.push(`Total: **${tracks.length}** track(s) in queue`);
  lines.push(`Volume: **${player.volume}%**`);
  if (player.isAutoplay) {
    lines.push(`Autoplay: **Enabled**`);
  }

  await reply(message, lines.join('\n'));
}
