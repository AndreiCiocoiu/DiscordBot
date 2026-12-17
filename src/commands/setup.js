// /setup -> creates the channels and the Member role if they don't exist yet.
// It never touches channels that already exist.
const {
  SlashCommandBuilder, ChannelType, PermissionFlagsBits, PermissionsBitField,
} = require('discord.js');
const config = require('../config');
const { findChannel, findMemberRole, isStaff, say, EPHEMERAL } = require('../util');

const data = new SlashCommandBuilder()
  .setName('setup')
  .setDescription('Create the missing channels and the Member role')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const V = PermissionFlagsBits.ViewChannel;
const S = PermissionFlagsBits.SendMessages;

// kind: read = everyone sees it but only staff writes, member = members only, staff = hidden
const LAYOUT = [
  { category: 'START HERE', channels: [
    { name: 'welcome', key: 'welcome', kind: 'read' },
    { name: 'rules', key: 'rules', kind: 'read' },
    { name: 'updates', key: 'updates', kind: 'read' },
  ] },
  { category: 'COMMUNITY', channels: [
    { name: 'chat', kind: 'member' },
    { name: 'showcase', kind: 'member' },
    { name: 'trading', kind: 'member' },
    { name: 'suggestions', key: 'suggestions', kind: 'member' },
    { name: 'off-topic', kind: 'member' },
  ] },
  { category: 'HELP', channels: [
    { name: 'bugs', key: 'bugs', kind: 'member' },
  ] },
  { category: 'STAFF', channels: [
    { name: 'mods', kind: 'staff' },
  ] },
];

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return say(interaction, 'Admins only.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const guild = interaction.guild;
  await guild.channels.fetch();
  await guild.roles.fetch();
  const made = [];

  let role = findMemberRole(guild);
  if (!role) {
    role = await guild.roles.create({ name: config.memberRole, reason: 'egg bowling setup' });
    made.push(`role ${role.name}`);
  }
  const everyone = guild.roles.everyone;

  for (const block of LAYOUT) {
    let cat = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase() === block.category.toLowerCase());
    if (!cat) {
      cat = await guild.channels.create({ name: block.category, type: ChannelType.GuildCategory });
      made.push(`category ${block.category}`);
    }
    for (const ch of block.channels) {
      if (findChannel(guild, ch.key || ch.name)) continue;
      // the bot always gets its own access, so read-only channels can't lock it out
      const overwrites = [{
        id: guild.members.me.id,
        allow: [V, S, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory],
      }];
      if (ch.kind === 'read') {
        overwrites.push({ id: everyone.id, allow: [V], deny: [S] });
      } else if (ch.kind === 'member') {
        overwrites.push({ id: everyone.id, deny: [V] });
        overwrites.push({ id: role.id, allow: [V, S] });
      } else {
        overwrites.push({ id: everyone.id, deny: [V] });
      }
      await guild.channels.create({
        name: ch.name, type: ChannelType.GuildText, parent: cat.id, permissionOverwrites: overwrites,
      });
      made.push(`#${ch.name}`);
    }
  }
  return interaction.editReply(
    (made.length ? 'Created: ' + made.join(', ') : 'Nothing to create, it is all there.') +
    '\nNow run /post everything.\nMake sure my role sits above Member in Server Settings > Roles, or the rules button can\'t give it.',
  );
}

module.exports = { data, execute };
