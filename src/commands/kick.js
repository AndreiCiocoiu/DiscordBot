const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('kick')
  .setDescription('Remove someone from the server (they can come back)')
  .setDefaultMemberPermissions(P.KickMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true))
  .addStringOption((o) => o.setName('reason').setDescription('Why').setRequired(true).setMaxLength(300));

async function execute(interaction) {
  if (!m.need(interaction, P.KickMembers)) return say(interaction, 'You can\'t kick people.');
  const user = interaction.options.getUser('user');
  const reason = interaction.options.getString('reason');
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  const no = m.blocked(interaction, member);
  if (no) return say(interaction, no);
  if (!member.kickable) return say(interaction, 'I can\'t kick that person (check my role and the Kick Members permission).');
  await m.dm(user, `You were kicked from the Moft Studio server: ${reason}`);
  await member.kick(`${interaction.user.tag}: ${reason}`);
  await m.log(interaction.guild, { emoji: '👢', title: 'Kicked', kind: 'kick', target: user, mod: interaction.user, reason });
  return say(interaction, `Kicked ${user}.`);
}

module.exports = { data, execute };
