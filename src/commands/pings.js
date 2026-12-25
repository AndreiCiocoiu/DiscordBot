const { SlashCommandBuilder } = require('discord.js');
const config = require('../config');
const { say } = require('../util');
const pings = require('../pings');

const data = new SlashCommandBuilder().setName('pings').setDescription('Choose what you want to get a ping for');

async function execute(interaction) {
  const row = pings.row(interaction.guild, interaction.member);
  if (!row) return say(interaction, 'There is nothing to choose yet. A mod has to run /studio first.');
  return say(interaction, 'What do you want a ping for?\n' + config.pings.map((p) => `**${p.role}**: ${p.says}`).join('\n'), [row]);
}

module.exports = { data, execute, buttons: { ping: pings.press } };
