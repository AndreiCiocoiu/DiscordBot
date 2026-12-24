const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('Ban someone from the server')
  .setDefaultMemberPermissions(P.BanMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true))
  .addStringOption((o) => o.setName('reason').setDescription('Why').setRequired(true).setMaxLength(300))
  .addIntegerOption((o) =>
    o.setName('delete').setDescription('Also delete their messages from the last...').addChoices(
      { name: 'don\'t delete', value: 0 },
      { name: '1 day', value: 1 },
      { name: '7 days', value: 7 },
    ),
  );

async function execute(interaction) {
  if (!m.need(interaction, P.BanMembers)) return say(interaction, 'You can\'t ban people.');
  const user = interaction.options.getUser('user');
  const reason = interaction.options.getString('reason');
  const days = interaction.options.getInteger('delete') || 0;
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (member) {
    const no = m.blocked(interaction, member);
    if (no) return say(interaction, no);
    if (!member.bannable) return say(interaction, 'I can\'t ban that person (check my role and the Ban Members permission).');
    await m.dm(user, `You were banned from the Moft Studio server: ${reason}`);
  }
  await interaction.guild.members.ban(user.id, { reason: `${interaction.user.tag}: ${reason}`, deleteMessageSeconds: days * 86400 });
  await m.log(interaction.guild, { emoji: '🔨', title: 'Banned', kind: 'ban', target: user, mod: interaction.user, reason, fields: [['Duration', 'Permanent']] });
  return say(interaction, `Banned ${user}.`);
}

module.exports = { data, execute };
