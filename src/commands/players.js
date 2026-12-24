const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { stats } = require('../roblox');
const { say } = require('../util');

const data = new SlashCommandBuilder().setName('players').setDescription(`How many people are playing ${config.game.full} right now`);
const last = new Map();

async function execute(interaction) {
  const now = Date.now();
  if (now - (last.get(interaction.user.id) || 0) < 30000) return say(interaction, 'Give it a few seconds.');
  last.set(interaction.user.id, now);
  await interaction.deferReply();
  const n = (x) => x.toLocaleString('en-GB');
  const e = new EmbedBuilder().setColor(config.color).setTitle(config.game.full);
  try {
    const s = await stats();
    if (!s.open) e.setDescription('Not open yet, it\'s still being tested. We\'ll say so here when it opens.');
    else {
      e.setURL(config.game.gameUrl)
        .setDescription(s.playing > 0 ? `**${n(s.playing)}** ${s.playing === 1 ? 'person is' : 'people are'} stacking right now.` : 'Nobody in right now. Dad is sleeping like a baby.')
        .addFields(
          { name: 'Playing now', value: n(s.playing), inline: true },
          { name: 'Visits', value: n(s.visits), inline: true },
          { name: 'Favourites', value: n(s.favorites), inline: true },
        );
    }
  } catch (err) {
    e.setDescription('Roblox didn\'t answer, try again in a minute.');
  }
  return interaction.editReply({ embeds: [e] });
}

module.exports = { data, execute };
