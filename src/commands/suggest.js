const {
  SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder,
} = require('discord.js');
const config = require('../config');
const { say, ensureBotAccess, NO_ACCESS } = require('../util');
const games = require('../games');

const data = new SlashCommandBuilder().setName('suggest').setDescription('Suggest something for one of our games')
  .addStringOption((o) => o.setName('game').setDescription('Which game').setRequired(true)
    .addChoices(...games.list().map((g) => ({ name: g.name, value: g.id }))));

async function execute(interaction) {
  const modal = new ModalBuilder().setCustomId('suggest:submit:' + (interaction.options.getString('game') || 'egg')).setTitle('Suggestion');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('idea').setLabel('Your idea').setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('What should we add or change?').setMaxLength(1000).setRequired(true),
    ),
  );
  return interaction.showModal(modal);
}

async function submit(interaction) {
  const game = games.get(interaction.customId.split(':')[2]) || games.get('egg');
  const channel = games.channel(interaction.guild, game, 'suggestions');
  if (!channel) return say(interaction, 'There is no suggestions channel yet. Ask a mod.');
  if (!(await ensureBotAccess(channel))) return say(interaction, 'I can\'t post in that channel yet. Ask a mod to fix my permissions.');
  const embed = new EmbedBuilder()
    .setColor(game.color)
    .setTitle(`${game.emoji} ${game.name} idea`)
    .setAuthor({ name: interaction.member?.displayName || interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
    .setDescription(interaction.fields.getTextInputValue('idea'))
    .setTimestamp();
  const msg = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  for (const e of ['👍', '👎']) await msg.react(e).catch(() => {});
  return say(interaction, `Posted: ${msg.url}`);
}

module.exports = { data, execute, modals: Object.fromEntries(games.list().map((g) => ['suggest:submit:' + g.id, submit])) };
