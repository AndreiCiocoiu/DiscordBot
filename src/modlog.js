// Warnings are kept in the bot's memory (store.js); every mod action is also written to the logs channel.
const { PermissionFlagsBits: P } = require('discord.js');
const logs = require('./logs');
const store = require('./store');

const load = () => store.get('warnings', {});
const save = (data) => store.set('warnings', data);

function addWarning(userId, modId, reason) {
  const data = load();
  (data[userId] = data[userId] || []).push({ by: modId, reason, at: Date.now() });
  save(data);
  return data[userId].length;
}
function getWarnings(userId) {
  return load()[userId] || [];
}
function clearWarnings(userId) {
  const data = load();
  const n = (data[userId] || []).length;
  delete data[userId];
  save(data);
  return n;
}

// Returns a message if the moderator can't act on this member, otherwise null.
function blocked(interaction, member) {
  const guild = interaction.guild;
  if (!member) return 'That person isn\'t in the server.';
  if (member.id === interaction.user.id) return 'Not on yourself.';
  if (member.id === guild.ownerId) return 'That\'s the server owner.';
  if (member.id === guild.client.user.id) return 'Nice try.';
  const mine = interaction.member.roles.highest.position;
  if (interaction.user.id !== guild.ownerId && mine <= member.roles.highest.position) {
    return 'They have the same or a higher role than you.';
  }
  if (guild.members.me.roles.highest.position <= member.roles.highest.position) {
    return 'My role is below theirs. Drag my role higher in Server Settings > Roles.';
  }
  return null;
}

function need(interaction, perm) {
  return interaction.memberPermissions.has(perm);
}

// A mod action in the log format: [Member: Bob] / [By: Moft] / [Reason: ...] / extras
async function log(guild, { emoji, title, kind, target, mod, reason, fields = [] }) {
  return logs.post(guild, {
    emoji, title, kind, group: 'mod',
    fields: [['Member', target ? logs.name(target) : null], ['By', logs.name(mod)], ['Reason', reason], ...fields],
  });
}

async function dm(user, text) {
  try { await user.send(text); return true; } catch (e) { return false; }
}

module.exports = { addWarning, getWarnings, clearWarnings, blocked, need, log, dm, P };
