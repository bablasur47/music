import { EmbedBuilder } from 'discord.js';

const extract = {
  otaku: d => d.url,
  purrbot: d => d.link,
  dog: d => d.message,
  cat: d => d[0].url,
  fox: d => d.image,
  duck: d => d.url,
  nekoslife: d => d.url,
  nekobot: d => d.message,
  meme: d => d.image,
  popfact: d => d.fact,
  popjoke: d => d.joke,
  eightball: d => d.answer,
  kanye: d => d.quote,
  advice: d => d.slip.advice,
  catfact: d => d.fact,
  uselessfact: d => d.text,
  geekjoke: d => d.joke,
  zen: d => d,
};

export function imageCmd(type, source, url, title) {
  return async (message) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('json') ? await res.json() : await res.text();
      const embed = new EmbedBuilder()
        .setTitle(title || type.charAt(0).toUpperCase() + type.slice(1))
        .setImage(extract[source](data))
        .setColor(0x2B2D31)
        .setFooter({ text: `Requested by ${message.author.username}` })
        .setTimestamp();
      await message.reply({ embeds: [embed] });
    } catch {
      await message.reply('Failed to fetch. Try again later.');
    }
  };
}

export function textCmd(type, source, url, title) {
  return async (message) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const data = await res.json();
      const embed = new EmbedBuilder()
        .setTitle(title || type.charAt(0).toUpperCase() + type.slice(1))
        .setDescription(extract[source](data))
        .setColor(0x2B2D31)
        .setFooter({ text: `Requested by ${message.author.username}` })
        .setTimestamp();
      await message.reply({ embeds: [embed] });
    } catch {
      await message.reply('Failed to fetch. Try again later.');
    }
  };
}

export function textRaw(type, url, title) {
  return async (message) => {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const embed = new EmbedBuilder()
        .setTitle(title || type.charAt(0).toUpperCase() + type.slice(1))
        .setDescription(await res.text())
        .setColor(0x2B2D31)
        .setFooter({ text: `Requested by ${message.author.username}` })
        .setTimestamp();
      await message.reply({ embeds: [embed] });
    } catch {
      await message.reply('Failed to fetch. Try again later.');
    }
  };
}
