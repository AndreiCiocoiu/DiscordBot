// /mute @user duration reason   (a Discord timeout)
const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('mute')
  .setDescription('Time someone out so they can\'t talk')
  .setDefaultMemberPermissions(P.ModerateMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true))
  .addIntegerOption((o) =>
    o.setName('for').setDescription('How long').setRequired(true).addChoices(
      { name: '10 minutes', value: 10 },
      { name: '1 hour', value: 60 },
      { name: '6 hours', value: 360 },
      { name: '1 day', value: 1440 },
      { name: '7 days', value: 10080 },
    ),
  )
  .addStringOption((o) => o.setName('reason').setDescription('Why').setRequired(true).setMaxLength(300));

async function execute(interaction) {
  if (!m.need(interaction, P.ModerateMembers)) return say(interaction, 'Mods only.');
  const user = interaction.options.getUser('user');
  const minutes = interaction.options.getInteger('for');
  const reason = interaction.options.getString('reason');
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  const no = m.blocked(interaction, member);
  if (no) return say(interaction, no);
  if (!member.moderatable) return say(interaction, 'I can\'t time that person out (check my role and the Moderate Members permission).');
  await member.timeout(minutes * 60 * 1000, `${interaction.user.tag}: ${reason}`);
  const label = minutes >= 1440 ? `${minutes / 1440} day(s)` : minutes >= 60 ? `${minutes / 60} hour(s)` : `${minutes} minutes`;
  await m.dm(user, `You've been muted in the Egg Bowling server for ${label}: ${reason}`);
  await m.log(interaction.guild, { emoji: '🔇', title: 'Muted', kind: 'mute', target: user, mod: interaction.user, reason, fields: [['Duration', label]] });
  return say(interaction, `Muted ${user} for ${label}.`);
}

module.exports = { data, execute };
