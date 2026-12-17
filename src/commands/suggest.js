const {
  SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder,
} = require('discord.js');
const config = require('../config');
const { findChannel, say, ensureBotAccess, NO_ACCESS } = require('../util');

const data = new SlashCommandBuilder().setName('suggest').setDescription('Suggest something for the game');

async function execute(interaction) {
  const modal = new ModalBuilder().setCustomId('suggest:submit').setTitle('Suggestion');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder().setCustomId('idea').setLabel('Your idea').setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('What should we add or change?').setMaxLength(1000).setRequired(true),
    ),
  );
  return interaction.showModal(modal);
}

async function submit(interaction) {
  const channel = findChannel(interaction.guild, 'suggestions');
  if (!channel) return say(interaction, 'There is no suggestions channel yet. Ask a mod.');
  if (!(await ensureBotAccess(channel))) return say(interaction, 'I can\'t post in that channel yet. Ask a mod to fix my permissions.');
  const embed = new EmbedBuilder()
    .setColor(config.color)
    .setAuthor({ name: interaction.member?.displayName || interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
    .setDescription(interaction.fields.getTextInputValue('idea'))
    .setTimestamp();
  const msg = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  for (const e of ['👍', '👎']) await msg.react(e).catch(() => {});
  return say(interaction, `Posted: ${msg.url}`);
}

module.exports = { data, execute, modals: { 'suggest:submit': submit } };
