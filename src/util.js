const { PermissionFlagsBits, MessageFlags } = require('discord.js');

const EPHEMERAL = MessageFlags.Ephemeral;
const config = require('./config');

const EXACT_ONLY = new Set(['modlogs', 'serverlogs', 'staffcommands', 'staffchat']);

const letters = (n) => n.toLowerCase().replace(/[^a-z]/g, '');
const RETIRED = new Set([...config.retired.categories, config.archive].map(letters));

// channels of the old games (and the archive): the bot never posts there
function isRetired(channel) {
  return !!channel.parent && RETIRED.has(letters(channel.parent.name));
}

// find a channel by the word it contains, or by an id in an env var (CHANNEL_RULES=123...)
function findChannel(guild, key) {
  const envId = process.env['CHANNEL_' + key.toUpperCase()];
  if (envId) {
    const byId = guild.channels.cache.get(envId);
    if (byId && !isRetired(byId)) return byId;
  }
  const words = [].concat(config.channels[key] || key);
  const text = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread() && !c.isVoiceBased() && !isRetired(c));
  // names can have emoji and separators in them ("📜┃rules"), so compare the plain letters too
  const plain = (n) => n.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
  for (const w of words) {
    const hit = text.find((c) => c.name === w || plain(c.name) === w);
    if (hit) return hit;
  }
  if (EXACT_ONLY.has(key)) return null;
  for (const w of words) {
    const hit = text.find((c) => c.name.toLowerCase().includes(w));
    if (hit) return hit;
  }
  return null;
}

function findMemberRole(guild) {
  const envId = process.env.MEMBER_ROLE_ID;
  if (envId && guild.roles.cache.get(envId)) return guild.roles.cache.get(envId);
  return guild.roles.cache.find((r) => r.name.toLowerCase() === config.memberRole.toLowerCase()) || null;
}

function isStaff(member) {
  return !!member && member.permissions.has(PermissionFlagsBits.ManageGuild);
}

async function say(interaction, content, components = []) {
  const payload = { content, components, flags: EPHEMERAL };
  if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
  return interaction.reply(payload);
}

// Can the bot write in this channel? If a channel blocks it (for example a read-only channel
// where @everyone can't send), try to give the bot its own permission there first.
const NEEDED = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.AddReactions,
  PermissionFlagsBits.ReadMessageHistory,
];

async function ensureBotAccess(channel) {
  const me = channel.guild.members.me;
  if (channel.permissionsFor(me).has(NEEDED)) return true;
  try {
    await channel.permissionOverwrites.edit(me.id, {
      ViewChannel: true,
      SendMessages: true,
      EmbedLinks: true,
      AddReactions: true,
      ReadMessageHistory: true,
    });
  } catch (e) {
    return false;
  }
  return channel.permissionsFor(me).has(NEEDED);
}

const NO_ACCESS =
  'I can\'t write in that channel. In Discord open the channel > Edit Channel > Permissions, add my role and allow Send Messages, Embed Links, Add Reactions and Read Message History. Or give my role Administrator.';

module.exports = { findChannel, isRetired, letters, findMemberRole, isStaff, say, ensureBotAccess, NO_ACCESS, EPHEMERAL };
