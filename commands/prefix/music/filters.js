import { reply } from '../../../util/components.js';
import emojis from '../../../util/emoji.js';

export const name = 'filters';
export const aliases = ['filter'];
export const description = 'Apply audio filters: bassboost, nightcore, vaporwave, 8d, slowmo, clear';
export const usage = 'filters [subcommand] [value]';

export async function execute(message, args) {
  if (!message.client.riffy) {
    await reply(message, `${emojis.error} Music system is not connected.`);
    return;
  }
  const player = message.client.riffy.players.get(message.guild.id);
  if (!player) {
    await reply(message, `${emojis.error} No music is playing.`);
    return;
  }

  const sub = args[0]?.toLowerCase();

  if (!sub || sub === 'list') {
    await reply(message,
      `${emojis.info} **Available Filters:**\n` +
      `\`bassboost\` — Boost bass (value 1-5)\n` +
      `\`nightcore\` — Faster + higher pitch\n` +
      `\`vaporwave\` — Slower + lower pitch\n` +
      `\`8d\` — 8D audio effect\n` +
      `\`slowmo\` — Slow motion effect\n` +
      `\`clear\` — Remove all filters`
    );
    return;
  }

  if (sub === 'bassboost') {
    const value = Math.min(Math.max(parseInt(args[1]) || 1, 1), 5);
    player.filters.setBassboost(true, { value });
    await reply(message, `${emojis.success} Bassboost set to **${value}**.`);
    return;
  }

  if (sub === 'nightcore') {
    player.filters.setNightcore(true);
    await reply(message, `${emojis.success} Nightcore enabled.`);
    return;
  }

  if (sub === 'vaporwave') {
    player.filters.setVaporwave(true);
    await reply(message, `${emojis.success} Vaporwave enabled.`);
    return;
  }

  if (sub === '8d') {
    player.filters.set8D(true);
    await reply(message, `${emojis.success} 8D enabled.`);
    return;
  }

  if (sub === 'slowmo') {
    player.filters.setSlowmode(true);
    await reply(message, `${emojis.success} Slowmo enabled.`);
    return;
  }

  if (sub === 'clear') {
    player.filters.clearFilters();
    await reply(message, `${emojis.success} All filters cleared.`);
    return;
  }

  await reply(message, `${emojis.warning} Unknown filter. Use \`filters list\` to see available filters.`);
}
