const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { stats } = require('../roblox');
const games = require('../games');
const { say } = require('../util');

const data = new SlashCommandBuilder().setName('players').setDescription('How many people are playing our games right now');
const last = new Map();

async function execute(interaction) {
  const now = Date.now();
  if (now - (last.get(interaction.user.id) || 0) < 30000) return say(interaction, 'Give it a few seconds.');
  last.set(interaction.user.id, now);
  await interaction.deferReply();
  const n = (x) => x.toLocaleString('en-GB');
  const embeds = [];
  for (const g of games.list()) {
    const e = new EmbedBuilder().setColor(g.color).setTitle(`${g.emoji} ${g.full}`).setURL(g.gameUrl);
    try {
      const s = await stats(g.universeId);
      if (s.hidden) e.setDescription('Not public yet, so there are no numbers to show. We\'ll announce when it opens.');
      else {
        e.setDescription(s.playing > 0 ? `**${n(s.playing)}** playing right now. Come and join them.` : 'Nobody in right now. Be the first.')
          .addFields(
            { name: '🎮 Playing now', value: n(s.playing), inline: true },
            { name: '👀 Visits', value: n(s.visits), inline: true },
            { name: '⭐ Favourites', value: n(s.favorites), inline: true },
          );
      }
    } catch (err) {
      e.setDescription('Roblox didn\'t answer, try again in a minute.');
    }
    embeds.push(e);
  }
  return interaction.editReply({ embeds });
}

module.exports = { data, execute };
