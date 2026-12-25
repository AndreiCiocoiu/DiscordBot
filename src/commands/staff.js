// /staff -> a cheat sheet of every staff command, only shown to the person who asks
const { SlashCommandBuilder, PermissionFlagsBits: P, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { say, EPHEMERAL } = require('../util');

const data = new SlashCommandBuilder()
  .setName('staff')
  .setDescription('List the staff commands')
  .setDefaultMemberPermissions(P.ModerateMembers);

function cheatSheet() {
  return new EmbedBuilder()
    .setColor(config.color)
    .setTitle('Staff commands')
    .addFields(
      {
        name: 'People',
        value:
          '`/warn user reason` warning, they get a DM\n' +
          '`/warnings user` see their warnings (`clear: true` wipes them)\n' +
          '`/mute user for reason` timeout: 10 min, 1 h, 6 h, 1 d or 7 d\n' +
          '`/unmute user`\n' +
          '`/kick user reason`\n' +
          '`/ban user reason` (can also delete their last 1 or 7 days of messages)',
      },
      {
        name: 'Channels',
        value:
          '`/purge amount [user]` delete recent messages here\n' +
          '`/slowmode seconds` 0 turns it off',
      },
      {
        name: 'Posts',
        value:
          '`/update` write a game update (opens a form)\n`/giveaway` give something away\n' +
          '`/post rules | welcome | bug guide | everything` post or refresh the fixed messages\n' +
          '`/check` shows which channels I found\n' +
          '`/staff-rooms` creates the private log rooms and the staff commands room (admins)',
      },
      {
        name: 'Admins only',
        value: '`/studio` builds the server around the game (asks first)\n`/stats` how the game is doing\n`/lock` and `/unlock` hide or open the server until people accept the rules\n`/undo-setup` removes the extra channels from the old setup',
      },
    )
    .setFooter({ text: 'Everything you do with these is written to the logs channels.' });
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(P.ModerateMembers)) return say(interaction, 'Staff only.');
  return interaction.reply({ embeds: [cheatSheet()], flags: EPHEMERAL });
}

module.exports = { data, execute, cheatSheet };
