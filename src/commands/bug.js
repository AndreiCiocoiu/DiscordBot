const {
  SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder,
} = require('discord.js');
const config = require('../config');
const status = require('../status');
const { findChannel, say, ensureBotAccess } = require('../util');

const data = new SlashCommandBuilder().setName('bug').setDescription(`Report a bug in ${config.game.full}`);

function row(id, label, style, placeholder, max, required = true) {
  return new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style)
      .setPlaceholder(placeholder).setMaxLength(max).setRequired(required),
  );
}

async function execute(interaction) {
  const modal = new ModalBuilder().setCustomId('bug:submit').setTitle('Bug report');
  modal.addComponents(
    row('what', 'What happened?', TextInputStyle.Paragraph, 'Tell us what went wrong', 1000),
    row('where', 'Where did it happen?', TextInputStyle.Short, 'Living room, bath, camping, car, street...', 100),
    row('device', 'What do you play on?', TextInputStyle.Short, 'Phone, tablet or PC', 60),
  );
  return interaction.showModal(modal);
}

async function submit(interaction) {
  const channel = findChannel(interaction.guild, 'bugs');
  if (!channel) return say(interaction, 'There is no bugs channel yet. Ask a mod.');
  if (!(await ensureBotAccess(channel))) return say(interaction, 'I can\'t post in that channel yet. Ask a mod to fix my permissions.');
  const embed = new EmbedBuilder()
    .setColor(0xff5f5f)
    .setAuthor({ name: interaction.member?.displayName || interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
    .setTitle('Bug report')
    .setDescription(interaction.fields.getTextInputValue('what'))
    .addFields(
      { name: 'Where', value: interaction.fields.getTextInputValue('where'), inline: true },
      { name: 'Device', value: interaction.fields.getTextInputValue('device'), inline: true },
    )
    .setFooter({ text: 'Reply under this with a screenshot or video if you have one' })
    .setTimestamp();
  const msg = await channel.send({ embeds: [embed], components: [status.row('bug', interaction.user.id)], allowedMentions: { parse: [] } });
  return say(interaction, `Thanks, got it: ${msg.url}\nReply under it with a screenshot or video if you have one.`);
}

module.exports = { data, execute, modals: { 'bug:submit': submit } };
