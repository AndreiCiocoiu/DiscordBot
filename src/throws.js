// Clips and pictures in #best-throws and #tall-piles get a 👍 to start with, and on Sunday the throw with the most reactions wins.
const { EmbedBuilder } = require('discord.js');
const config = require('./config');
const { findChannel } = require('./util');

const hasMedia = (m) => m.attachments.size > 0 || /https?:\/\/\S+/.test(m.content || '');

async function seen(message) {
  if (!message.guild || message.author.bot || !hasMedia(message)) return;
  const rooms = ['throws', 'piles'].map((k) => findChannel(message.guild, k)?.id);
  if (rooms.includes(message.channel.id)) await message.react('👍').catch(() => {});
}

// reactions by people: the bot's own 👍 doesn't count
const score = (m) => [...m.reactions.cache.values()].reduce((a, r) => a + r.count - (r.me ? 1 : 0), 0);

async function pick(guild) {
  const from = findChannel(guild, 'throws');
  const to = findChannel(guild, 'general');
  if (!from || !to) return null;
  const since = Date.now() - 7 * 86400000;
  let best = null;
  let before;
  for (let page = 0; page < 5; page++) {
    const list = await from.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    for (const m of list.values()) {
      if (m.createdTimestamp < since || m.author.bot || !hasMedia(m)) continue;
      const points = score(m);
      if (points > 0 && (!best || points > best.points)) best = { m, points };
    }
    const last = list.last();
    if (list.size < 100 || !last || last.createdTimestamp < since) break;
    before = last.id;
  }
  if (!best) return null;
  const e = new EmbedBuilder().setColor(config.color).setTitle('Throw of the week')
    .setDescription(`${best.m.author} got thrown out best this week, with ${best.points} ${best.points === 1 ? 'reaction' : 'reactions'}.\n[Watch it here](${best.m.url})`);
  const picture = best.m.attachments.find((a) => (a.contentType || '').startsWith('image/'));
  if (picture) e.setImage(picture.url);
  await to.send({ embeds: [e], allowedMentions: { users: [best.m.author.id] } });
  return best.m;
}

module.exports = { seen, pick };
