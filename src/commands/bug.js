const {
  SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder,
} = require('discord.js');
const config = require('../config');
const { say, ensureBotAccess, NO_ACCESS } = require('../util');
const games = require('../games');

const data = new SlashCommandBuilder().setName('bug').setDescription('Report a bug in one of our games')
  .addStringOption((o) => o.setName('game').setDescription('Which game').setRequired(true)
    .addChoices(...games.list().map((g) => ({ name: g.name, value: g.id }))));

function row(id, label, style, placeholder, max, required = true) {
  return new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style)
      .setPlaceholder(placeholder).setMaxLength(max).setRequired(required),
  );
}

async function execute(interaction) {
  const modal = new ModalBuilder().setCustomId('bug:submit:' + (interaction.options.getString('game') || 'egg')).setTitle('Bug report');
  modal.addComponents(
    row('what', 'What happened?', TextInputStyle.Paragraph, 'Tell us what went wrong', 1000),
    row('where', 'Where did it happen?', TextInputStyle.Short, 'Map, egg, screen...', 100),
    row('device', 'What do you play on?', TextInputStyle.Short, 'Phone, tablet or PC', 60),
  );
  return interaction.showModal(modal);
}

async function submit(interaction) {
  const game = games.get(interaction.customId.split(':')[2]) || games.get('egg');
  const channel = games.channel(interaction.guild, game, 'bugs');
  if (!channel) return say(interaction, 'There is no bugs channel yet. Ask a mod.');
  if (!(await ensureBotAccess(channel))) return say(interaction, 'I can\'t post in that channel yet. Ask a mod to fix my permissions.');
  const embed = new EmbedBuilder()
    .setColor(0xff5f5f)
    .setAuthor({ name: interaction.member?.displayName || interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
    .setTitle(`${game.emoji} ${game.name} bug report`)
    .setDescription(interaction.fields.getTextInputValue('what'))
    .addFields(
      { name: 'Where', value: interaction.fields.getTextInputValue('where'), inline: true },
      { name: 'Device', value: interaction.fields.getTextInputValue('device'), inline: true },
    )
    .setFooter({ text: 'Reply under this with a screenshot or video if you have one' })
    .setTimestamp();
  const msg = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  return say(interaction, `Thanks, got it: ${msg.url}\nReply under it with a screenshot or video if you have one.`);
}

module.exports = { data, execute, modals: Object.fromEntries(games.list().map((g) => ['bug:submit:' + g.id, submit])) };
