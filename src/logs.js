// One place that writes to the logs channel, always in the same shape:
//   [Member: Bob] / [By: Moft] / [Reason: spam] / [Duration: 1 hour]
// Names, never IDs.
const { EmbedBuilder } = require('discord.js');
const { findChannel, ensureBotAccess } = require('./util');

const COLORS = {
  join: 0x57f287, leave: 0x95a5a6, ban: 0xe74c3c, kick: 0xff6b6b, mute: 0xff9f43,
  warn: 0xffc93c, edit: 0x5dade2, delete: 0xe67e73, role: 0x9b59b6, channel: 0x1abc9c,
  voice: 0x48c9b0, invite: 0x3498db, staff: 0xf1c40f, info: 0xffc93c,
};

const ready = new Set(); // channels the bot already has access to
let quietUntil = 0;

// While the bot itself is changing lots of roles/channels (/lock), don't log every single change.
function quiet(ms) { quietUntil = Math.max(quietUntil, Date.now() + ms); }
function isQuiet() { return Date.now() < quietUntil; }
const skipRole = new Set(); // members whose next role change is the bot's own doing
function ignoreRoleFor(userId) { skipRole.add(userId); setTimeout(() => skipRole.delete(userId), 15000).unref(); }
function roleIgnored(userId) { return skipRole.has(userId); }

function name(x) {
  if (!x) return 'unknown';
  const user = x.user || x;
  const display = x.displayName || user.globalName || user.username || 'unknown';
  return user.username && display !== user.username ? `${display} (@${user.username})` : display;
}

// Two kinds of logs: 'mod' (bans, kicks, mutes, warnings and so on) and 'server' (everything else, including which staff command was run).
// Mod logs go to #mod-logs, the rest to #server-logs. With only one of them, mod logs use it too.
// Mod logs can also fall back to #staff-chat. The server stream never lands in the wrong room.
const MOD_KINDS = new Set(['ban', 'kick', 'mute', 'warn']) // staff commands themselves go to the server logs;

function channelFor(guild, group) {
  if (group === 'mod') {
    return findChannel(guild, 'modlogs') || findChannel(guild, 'serverlogs') || findChannel(guild, 'staffchat');
  }
  return findChannel(guild, 'serverlogs');
}

function isLogChannel(channel) {
  const g = channel && channel.guild;
  if (!g) return false;
  return ['modlogs', 'serverlogs'].some((k) => {
    const c = findChannel(g, k);
    return c && c.id === channel.id;
  });
}

const quote = (t) => t.split('\n').map((l) => '> ' + l).join('\n');

// fields: [['Member', 'Bob'], ['Reason', 'spam']]. Empty values are skipped.
// group: 'mod' or 'server' (default: from kind)
async function post(guild, { emoji, title, kind = 'info', group, color, fields = [] }) {
  const ch = channelFor(guild, group || (MOD_KINDS.has(kind) ? 'mod' : 'server'));
  if (!ch) return;
  try {
    if (!ready.has(ch.id)) {
      if (!(await ensureBotAccess(ch))) return;
      ready.add(ch.id);
    }
    const short = [];
    const long = [];
    for (const [k, v] of fields) {
      if (v === undefined || v === null || v === '') continue;
      const s = String(v);
      (s.length > 70 || s.includes('\n') ? long : short).push([k, s]);
    }
    const parts = [];
    if (short.length) parts.push(short.map(([k, v]) => `[${k}: ${v}]`).join(' / '));
    for (const [k, v] of long) parts.push(`**${k}**\n${quote(v.length > 900 ? v.slice(0, 900) + '...' : v)}`);
    const embed = new EmbedBuilder()
      .setColor(color || COLORS[kind] || COLORS.info)
      .setTitle(`${emoji || '📝'} ${title}`)
      .setDescription(parts.join('\n\n').slice(0, 4000) || '-')
      .setTimestamp();
    await ch.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (e) {
    console.warn('logs:', e.message);
  }
}

module.exports = { post, name, isLogChannel, channelFor, quiet, isQuiet, ignoreRoleFor, roleIgnored, COLORS };
