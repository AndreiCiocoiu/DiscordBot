const { SlashCommandBuilder, PermissionFlagsBits: P, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { say, EPHEMERAL } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('warnings')
  .setDescription('See someone\'s warnings, or clear them')
  .setDefaultMemberPermissions(P.ModerateMembers)
  .addUserOption((o) => o.setName('user').setDescription('Who').setRequired(true))
  .addBooleanOption((o) => o.setName('clear').setDescription('Wipe their warnings'));

async function execute(interaction) {
  if (!m.need(interaction, P.ModerateMembers)) return say(interaction, 'Mods only.');
  const user = interaction.options.getUser('user');
  if (interaction.options.getBoolean('clear')) {
    const n = m.clearWarnings(user.id);
    await m.log(interaction.guild, { emoji: '🧽', title: 'Warnings cleared', kind: 'warn', target: user, mod: interaction.user, fields: [['Removed', n]] });
    return say(interaction, `Cleared ${n} warning(s) for ${user}.`);
  }
  const list = m.getWarnings(user.id);
  if (!list.length) return say(interaction, `${user} has no warnings.`);
  const lines = list.slice(-10).map((w, i) => `**${list.length - Math.min(10, list.length) + i + 1}.** <t:${Math.floor(w.at / 1000)}:d> by <@${w.by}>: ${w.reason}`);
  const embed = new EmbedBuilder().setColor(config.color).setTitle(`Warnings for ${user.username}`).setDescription(lines.join('\n'));
  return interaction.reply({ embeds: [embed], flags: EPHEMERAL, allowedMentions: { parse: [] } });
}

module.exports = { data, execute };
