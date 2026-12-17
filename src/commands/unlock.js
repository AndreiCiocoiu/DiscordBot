// /unlock -> undoes /lock: the channels it hid become visible to everyone again.
// Only channels that carry the lock's mark (hidden for @everyone, shown to Member) are touched.
const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require('discord.js');
const { say, EPHEMERAL } = require('../util');
const { lockedByUs, names, findMemberRole } = require('../gate');

const data = new SlashCommandBuilder()
  .setName('unlock')
  .setDescription('Undo /lock, open the channels to everyone again')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const pending = new Set();

function find(guild) {
  const role = findMemberRole(guild);
  if (!role) return { role: null, list: [] };
  const list = [...guild.channels.cache.values()].filter(
    (c) => !c.isThread() && c.type !== ChannelType.GuildCategory && lockedByUs(c, guild.roles.everyone.id, role.id),
  );
  return { role, list };
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return say(interaction, 'Admins only.');
  await interaction.guild.channels.fetch();
  const { list } = find(interaction.guild);
  if (!list.length) return say(interaction, 'Nothing to undo. No channels are hidden by /lock.');
  pending.add(interaction.user.id);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('unlock:confirm').setLabel('Open them up').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('unlock:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({
    content: `These ${list.length} channels would be visible to everybody again: ${names(list)}.\nThe Member role stays, nobody loses it.`.slice(0, 1990),
    components: [row],
    flags: EPHEMERAL,
  });
}

async function confirm(interaction) {
  if (!pending.delete(interaction.user.id)) return interaction.update({ content: 'That preview expired. Run /unlock again.', components: [] });
  await interaction.update({ content: 'Working on it...', components: [] });
  const { role, list } = find(interaction.guild);
  let n = 0;
  for (const c of list) {
    try {
      await c.permissionOverwrites.edit(interaction.guild.roles.everyone.id, { ViewChannel: null });
      await c.permissionOverwrites.edit(role.id, { ViewChannel: null });
      n++;
    } catch (e) { console.warn(`unlock: #${c.name}: ${e.message}`); }
  }
  return interaction.editReply({ content: `Done. ${n} of ${list.length} channels are open to everyone again.`, components: [] });
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was changed.', components: [] });
}

module.exports = { data, execute, buttons: { 'unlock:confirm': confirm, 'unlock:cancel': cancel } };
