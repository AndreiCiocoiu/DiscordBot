// light auto-moderation: unknown links, repeated messages, mass pings
const { PermissionFlagsBits } = require('discord.js');
const config = require('./config');
const logs = require('./logs');

const recent = new Map(); // userId -> [{ t, text }]
const LINK = /(https?:\/\/[^\s<>]+|discord\.gg\/\S+|www\.[^\s<>]+)/gi;

function hostOf(url) {
  try {
    const u = new URL(url.startsWith('http') ? url : 'https://' + url);
    return u.hostname.replace(/^www\./, '').toLowerCase() + (u.pathname || '');
  } catch (e) {
    return url.toLowerCase();
  }
}

function linkAllowed(url) {
  const h = hostOf(url);
  return config.allowedLinkHosts.some((a) => h === a || h.startsWith(a) || h.split('/')[0].endsWith('.' + a.split('/')[0]));
}

async function tell(channel, text) {
  const m = await channel.send(text).catch(() => null);
  if (m) setTimeout(() => m.delete().catch(() => {}), 7000);
}

async function check(message) {
  if (!message.guild || message.author.bot || !message.member) return;
  if (message.member.permissions.has(PermissionFlagsBits.ManageMessages)) return;

  const text = message.content || '';

  // links that aren't on the allowed list
  const links = text.match(LINK) || [];
  if (links.some((l) => !linkAllowed(l))) {
    await message.delete().catch(() => {});
    logs.post(message.guild, {
      emoji: '🔗', title: 'Link removed', kind: 'delete', group: 'mod',
      fields: [['Member', logs.name(message.member)], ['Channel', '#' + message.channel.name], ['Reason', 'Link not on the allowed list'], ['Message', text]],
    });
    return tell(message.channel, `${message.author}, links need a mod's ok first.`);
  }

  // mass pings
  if (message.mentions.users.size >= 5 || message.mentions.everyone) {
    await message.delete().catch(() => {});
    await message.member.timeout(10 * 60 * 1000, 'mass ping').catch(() => {});
    logs.post(message.guild, {
      emoji: '🔇', title: 'Auto mute', kind: 'mute',
      fields: [['Member', logs.name(message.member)], ['By', 'Auto filter'], ['Reason', 'Mass ping'], ['Duration', '10 minutes'], ['Channel', '#' + message.channel.name]],
    });
    return tell(message.channel, `${message.author} got a 10 minute timeout for mass pinging.`);
  }

  // spam: 5 messages in 6 seconds, or the same message 3 times in 30 seconds
  const now = Date.now();
  const list = (recent.get(message.author.id) || []).filter((x) => now - x.t < 30000);
  list.push({ t: now, text, id: message.id, ch: message.channel.id });
  recent.set(message.author.id, list);
  const fast = list.filter((x) => now - x.t < 6000).length >= 5;
  const same = text.length > 3 && list.filter((x) => x.text === text).length >= 3;
  if (fast || same) {
    for (const x of list) {
      const ch = message.guild.channels.cache.get(x.ch);
      if (ch) ch.messages.delete(x.id).catch(() => {});
    }
    recent.delete(message.author.id);
    await message.member.timeout(10 * 60 * 1000, 'spam').catch(() => {});
    logs.post(message.guild, {
      emoji: '🔇', title: 'Auto mute', kind: 'mute',
      fields: [['Member', logs.name(message.member)], ['By', 'Auto filter'], ['Reason', 'Spam'], ['Duration', '10 minutes'], ['Channel', '#' + message.channel.name]],
    });
    return tell(message.channel, `${message.author} got a 10 minute timeout for spamming.`);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of recent) if (!v.some((x) => now - x.t < 30000)) recent.delete(k);
}, 60000).unref();

module.exports = { check, linkAllowed };
