const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { stats } = require('../roblox');
const { say } = require('../util');

const data = new SlashCommandBuilder().setName('players').setDescription('How many people are playing right now');
const last = new Map();

async function execute(interaction) {
  const now = Date.now();
  if (now - (last.get(interaction.user.id) || 0) < 30000) return say(interaction, 'Give it a few seconds.');
  last.set(interaction.user.id, now);
  await interaction.deferReply();
  try {
    const s = await stats();
    if (s.hidden) {
      const soon = new EmbedBuilder()
        .setColor(config.color)
        .setTitle(`🥚 ${config.gameName}`)
        .setDescription('The game isn\'t public yet, so there are no player numbers to show.\nStay in the server, we\'ll announce when it opens.');
      return interaction.editReply({ embeds: [soon] });
    }
    const n = (x) => x.toLocaleString('en-GB');
    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle(`🥚 ${config.gameName}`)
      .setURL(config.gameUrl)
      .setDescription(s.playing > 0 ? `**${n(s.playing)}** playing right now. Come and bowl.` : 'Nobody in right now. Be the first.')
      .addFields(
        { name: '🎳 Playing now', value: n(s.playing), inline: true },
        { name: '👀 Visits', value: n(s.visits), inline: true },
        { name: '⭐ Favourites', value: n(s.favorites), inline: true },
      );
    return interaction.editReply({ embeds: [embed] });
  } catch (e) {
    return interaction.editReply('Roblox didn\'t answer, try again in a minute.');
  }
}

module.exports = { data, execute };
