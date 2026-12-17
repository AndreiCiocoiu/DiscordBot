const { PermissionFlagsBits } = require('discord.js');
const config = require('./config');

// find a channel by the word it contains, or by an id in an env var (CHANNEL_RULES=123...)
function findChannel(guild, key) {
  const envId = process.env['CHANNEL_' + key.toUpperCase()];
  if (envId) {
    const byId = guild.channels.cache.get(envId);
    if (byId) return byId;
  }
  const word = config.channels[key] || key;
  const text = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread() && !c.isVoiceBased());
  return (
    text.find((c) => c.name === word) ||
    text.find((c) => c.name.toLowerCase().includes(word)) ||
    null
  );
}

function findMemberRole(guild) {
  const envId = process.env.MEMBER_ROLE_ID;
  if (envId && guild.roles.cache.get(envId)) return guild.roles.cache.get(envId);
  return guild.roles.cache.find((r) => r.name.toLowerCase() === config.memberRole.toLowerCase()) || null;
}

function isStaff(member) {
  return !!member && member.permissions.has(PermissionFlagsBits.ManageGuild);
}

async function say(interaction, content) {
  const payload = { content, ephemeral: true };
  if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
  return interaction.reply(payload);
}

module.exports = { findChannel, findMemberRole, isStaff, say };
