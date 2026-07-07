import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import emojis from '../../../util/emoji.js';
import { formatTime } from '../../../util/riffy.js';

export const data = new SlashCommandBuilder()
  .setName('queue')
  .setDescription('Show the current music queue');

export async function execute(interaction) {
  const riffy = interaction.client.riffy;
  if (!riffy) {
    await interaction.reply({ content: `${emojis.error} Music system is not connected.`, flags: MessageFlags.Ephemeral });
    return;
  }
  const player = riffy.players.get(interaction.guild.id);
  if (!player) {
    await interaction.reply({ content: `${emojis.error} No music is playing.`, flags: MessageFlags.Ephemeral });
    return;
  }

  const current = player.current;
  const tracks = player.queue;

  if (!current && !tracks.length) {
    await interaction.reply(`${emojis.info} Queue is empty.`);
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
  if (player.isAutoplay) lines.push(`Autoplay: **Enabled**`);

  await interaction.reply(lines.join('\n'));
}
