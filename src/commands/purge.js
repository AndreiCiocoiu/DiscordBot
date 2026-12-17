// /purge amount [user] -> deletes recent messages in this channel (Discord only allows the last 14 days)
const { SlashCommandBuilder, PermissionFlagsBits: P } = require('discord.js');
const { say, EPHEMERAL } = require('../util');
const m = require('../modlog');
const logs = require('../logs');

const data = new SlashCommandBuilder()
  .setName('purge')
  .setDescription('Delete recent messages in this channel')
  .setDefaultMemberPermissions(P.ManageMessages)
  .addIntegerOption((o) => o.setName('amount').setDescription('How many (1-100)').setRequired(true).setMinValue(1).setMaxValue(100))
  .addUserOption((o) => o.setName('user').setDescription('Only this person\'s messages'));

async function execute(interaction) {
  if (!m.need(interaction, P.ManageMessages)) return say(interaction, 'Mods only.');
  const channel = interaction.channel;
  if (!channel || !channel.bulkDelete) return say(interaction, 'Can\'t do that here.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const amount = interaction.options.getInteger('amount');
  const user = interaction.options.getUser('user');
  try {
    let toDelete = amount;
    if (user) {
      const recent = await channel.messages.fetch({ limit: 100 });
      toDelete = [...recent.filter((x) => x.author.id === user.id).values()].slice(0, amount);
      if (!toDelete.length) return interaction.editReply('No recent messages from them here.');
    }
    logs.quiet(5000); // the purge itself gets one log line, not two
    const done = await channel.bulkDelete(toDelete, true);
    await m.log(interaction.guild, { emoji: '🧹', title: 'Purge', kind: 'delete', target: user, mod: interaction.user, fields: [['Channel', '#' + channel.name], ['Deleted', done.size]] });
    return interaction.editReply(`Deleted ${done.size} message(s).${done.size < amount && !user ? ' (Anything older than 14 days can\'t be bulk deleted.)' : ''}`);
  } catch (e) {
    return interaction.editReply('I couldn\'t delete there. I need Manage Messages in this channel.');
  }
}

module.exports = { data, execute };
