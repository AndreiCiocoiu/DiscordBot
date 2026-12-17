const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say } = require('../util');
const m = require('../modlog');

const data = new SlashCommandBuilder()
  .setName('slowmode')
  .setDescription('Set slowmode in this channel (0 turns it off)')
  .setDefaultMemberPermissions(P.ManageChannels)
  .addIntegerOption((o) => o.setName('seconds').setDescription('0 to 600').setRequired(true).setMinValue(0).setMaxValue(600));

async function execute(interaction) {
  if (!m.need(interaction, P.ManageChannels)) return say(interaction, 'Mods only.');
  const s = interaction.options.getInteger('seconds');
  try {
    await interaction.channel.setRateLimitPerUser(s, `by ${interaction.user.tag}`);
  } catch (e) {
    return say(interaction, 'I couldn\'t change that. I need Manage Channels here.');
  }
  await m.log(interaction.guild, { emoji: '🐌', title: 'Slowmode', kind: 'channel', mod: interaction.user, fields: [['Channel', '#' + interaction.channel.name], ['Now', s ? s + ' seconds' : 'off']] });
  return say(interaction, s ? `Slowmode is ${s} seconds in this channel.` : 'Slowmode is off.');
}

module.exports = { data, execute };
