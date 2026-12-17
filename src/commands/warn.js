// /warn @user reason   and   /warnings @user
const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say, EPHEMERAL, findChannel } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('warn')
  .setDescription('Give someone a warning')
  .setDefaultMemberPermissions(P.ModerateMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true))
  .addStringOption((o) => o.setName('reason').setDescription('Why').setRequired(true).setMaxLength(300));

async function execute(interaction) {
  if (!m.need(interaction, P.ModerateMembers)) return say(interaction, 'Mods only.');
  const user = interaction.options.getUser('user');
  const reason = interaction.options.getString('reason');
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  const no = m.blocked(interaction, member);
  if (no) return say(interaction, no);
  const count = m.addWarning(user.id, interaction.user.id, reason);
  const rules = findChannel(interaction.guild, 'rules');
  const sent = await m.dm(user, `You got a warning in the Egg Bowling server: ${reason}\nThe rules are in ${rules ? '#' + rules.name : 'the rules channel'}. Next time it could be a mute.`);
  await m.log(interaction.guild, { emoji: '⚠️', title: 'Warning', kind: 'warn', target: user, mod: interaction.user, reason, fields: [['Warning', `#${count}`]] });
  const hint = count >= 3 ? '\nThat\'s 3 or more warnings, think about a /mute.' : '';
  return say(interaction, `Warned ${user}. That's warning #${count} for them.${sent ? '' : ' (Their DMs are closed, they didn\'t get the message.)'}${hint}`);
}

module.exports = { data, execute };
