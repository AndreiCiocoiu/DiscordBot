// /stats -> how the game is doing, for admins
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const reports = require('../reports');
const { hasKey } = require('../gamedata');
const { say, EPHEMERAL } = require('../util');

const data = new SlashCommandBuilder()
  .setName('stats')
  .setDescription('How the game is doing: visits, how long people stay, how far new players get')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption((o) => o.setName('when').setDescription('Which days (default today)')
    .addChoices(...Object.entries(reports.PERIODS).map(([value, p]) => ({ name: p.name.toLowerCase(), value }))));

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return say(interaction, 'Admins only.');
  if (!hasKey()) return say(interaction, reports.NO_KEY);
  await interaction.deferReply({ flags: EPHEMERAL });
  try {
    return await interaction.editReply(reports.strip(await reports.build(interaction.options.getString('when') || 'today')));
  } catch (e) {
    console.warn('stats:', e.message);
    return interaction.editReply(/^Roblox/.test(e.message) ? e.message : 'I couldn\'t read the numbers just now. Try again in a minute.');
  }
}

module.exports = { data, execute };
