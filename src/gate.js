// Shared bits for /lock and /unlock (the "read the rules first" gate).
const { PermissionFlagsBits: P, ChannelType } = require('discord.js');
const { findChannel, findMemberRole } = require('./util');

const STAFF_BITS = [P.Administrator, P.ManageGuild, P.ManageMessages, P.ModerateMembers];

function isStaffRole(role) {
  return !role.managed && STAFF_BITS.some((b) => role.permissions.has(b));
}

// Which channels get hidden, which are left alone, which stay open to everyone.
async function plan(guild) {
  await guild.channels.fetch();
  await guild.roles.fetch();
  const everyone = guild.roles.everyone;
  const welcome = findChannel(guild, 'welcome');
  const rules = findChannel(guild, 'rules');
  const open = [welcome, rules].filter(Boolean);
  const openIds = new Set(open.map((c) => c.id));
  const hide = [];
  const skip = [];
  for (const c of guild.channels.cache.values()) {
    if (c.isThread() || c.type === ChannelType.GuildCategory || openIds.has(c.id)) continue;
    const ow = c.permissionOverwrites.cache.get(everyone.id);
    if (ow && ow.deny.has(P.ViewChannel)) skip.push(c); // already private (staff channels and so on)
    else hide.push(c);
  }
  const staff = guild.roles.cache.filter((r) => r.id !== everyone.id && isStaffRole(r));
  return { welcome, rules, open, hide, skip, staff: [...staff.values()] };
}

// the bot keeps its own access so hiding a channel from @everyone can't lock it out
async function botAccess(channel) {
  const me = channel.guild.members.me;
  const perms = { ViewChannel: true };
  if (channel.isTextBased()) {
    Object.assign(perms, { SendMessages: true, EmbedLinks: true, AddReactions: true, ReadMessageHistory: true });
  }
  await channel.permissionOverwrites.edit(me.id, perms);
}

// a channel we hid: @everyone can't see it and Member can
function lockedByUs(channel, everyoneId, memberId) {
  const a = channel.permissionOverwrites.cache.get(everyoneId);
  const b = channel.permissionOverwrites.cache.get(memberId);
  return !!(a && a.deny.has(P.ViewChannel) && b && b.allow.has(P.ViewChannel));
}

function names(list, max = 25) {
  const shown = list.slice(0, max).map((c) => '#' + c.name);
  if (list.length > max) shown.push(`and ${list.length - max} more`);
  return shown.join(', ') || 'none';
}

module.exports = { plan, botAccess, lockedByUs, names, isStaffRole, findMemberRole };
