const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('unmute')
  .setDescription('Let someone talk again')
  .setDefaultMemberPermissions(P.ModerateMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true));

async function execute(interaction) {
  if (!m.need(interaction, P.ModerateMembers)) return say(interaction, 'Mods only.');
  const user = interaction.options.getUser('user');
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) return say(interaction, 'That person isn\'t in the server.');
  if (!member.isCommunicationDisabled()) return say(interaction, 'They aren\'t muted.');
  await member.timeout(null, `unmuted by ${interaction.user.tag}`);
  await m.log(interaction.guild, { emoji: '🔊', title: 'Unmuted', kind: 'join', target: user, mod: interaction.user });
  return say(interaction, `Unmuted ${user}.`);
}

module.exports = { data, execute };
