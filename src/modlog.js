// Warnings are kept in a small json file; every mod action is also written to the logs channel.
const fs = require('fs');
const path = require('path');
const { PermissionFlagsBits: P } = require('discord.js');
const logs = require('./logs');

// On Railway, point DATA_DIR at the volume's mount path so warnings survive a redeploy.
const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'warnings.json');

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return {}; }
}
function save(data) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
    fs.renameSync(FILE + '.tmp', FILE);
    return true;
  } catch (e) {
    console.warn('could not save warnings:', e.message);
    return false;
  }
}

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
    emoji, title, kind, fallback: true,
    fields: [['Member', target ? logs.name(target) : null], ['By', logs.name(mod)], ['Reason', reason], ...fields],
  });
}

async function dm(user, text) {
  try { await user.send(text); return true; } catch (e) { return false; }
}

module.exports = { addWarning, getWarnings, clearWarnings, blocked, need, log, dm, P };
