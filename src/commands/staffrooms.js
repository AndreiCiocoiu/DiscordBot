// /staff-rooms -> creates private rooms for staff: #mod-logs (moderation), #server-logs (everything else)
// and #staff-commands (where staff use the bot). It only creates what's missing, shows you the plan first,
// and does nothing until you press Confirm.
const {
  SlashCommandBuilder, PermissionFlagsBits: P, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { findChannel, say, EPHEMERAL } = require('../util');
const { isStaffRole } = require('../gate');
const logs = require('../logs');
const staff = require('./staff');

const data = new SlashCommandBuilder()
  .setName('staff-rooms')
  .setDescription('Create the private logs and staff commands rooms')
  .setDefaultMemberPermissions(P.Administrator);

const pending = new Set();

function staffCategory(guild) {
  return guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase().replace(/[^a-z]/g, '').includes('staff'),
  ) || null;
}

function wanted(guild) {
  return [
    { key: 'modlogs', name: 'mod-logs', exists: findChannel(guild, 'modlogs'), topic: 'Moderation: bans, kicks, mutes, warnings, purges, auto mutes, removed links. Written by the bot, read only.' },
    { key: 'serverlogs', name: 'server-logs', exists: findChannel(guild, 'serverlogs'), topic: 'Everything else: joins, leaves, edited and deleted messages, roles, channels, voice, invites and every staff command run. Written by the bot, read only.' },
    { key: 'staffcommands', name: 'staff-commands', exists: findChannel(guild, 'staffcommands'), topic: 'Use the bot commands here. /staff shows the list.' },
  ];
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(P.Administrator)) return say(interaction, 'Admins only.');
  await interaction.guild.channels.fetch();
  await interaction.guild.roles.fetch();
  const guild = interaction.guild;
  const cat = staffCategory(guild);
  const list = wanted(guild);
  const missing = list.filter((w) => !w.exists);
  const text = [
    ...list.map((w) => (w.exists ? `• ${w.exists} already exists, I'll use it` : `• Create **#${w.name}**${cat ? ` in ${cat.name}` : ''}`)),
    '',
    missing.length ? 'New rooms are hidden from everyone except staff roles and me. The two log rooms are read only. Nothing else is touched.' : 'Nothing to create.',
  ].join('\n');
  if (!missing.length) return say(interaction, text);
  pending.add(interaction.user.id);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('rooms:confirm').setLabel('Create them').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('rooms:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({ content: text, components: [row], flags: EPHEMERAL });
}

async function confirm(interaction) {
  if (!pending.delete(interaction.user.id)) return interaction.update({ content: 'That expired. Run /staff-rooms again.', components: [] });
  const guild = interaction.guild;
  await interaction.update({ content: 'Creating...', components: [] });
  logs.quiet(60 * 1000);
  const me = guild.members.me;
  const cat = staffCategory(guild);
  const staffRoles = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id && isStaffRole(r));
  const out = [];
  try {
    for (const w of wanted(guild)) {
      if (w.exists) { out.push(`${w.exists} (already there)`); continue; }
      const readOnly = w.key !== 'staffcommands';
      const overwrites = [
        { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
        { id: me.id, allow: [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AddReactions, P.ReadMessageHistory, P.ManageMessages] },
        ...staffRoles.map((r) => ({
          id: r.id,
          allow: [P.ViewChannel, P.ReadMessageHistory, ...(readOnly ? [] : [P.SendMessages, P.EmbedLinks, P.AttachFiles])],
          deny: readOnly ? [P.SendMessages] : [],
        })),
      ];
      const ch = await guild.channels.create({
        name: w.name, type: ChannelType.GuildText, topic: w.topic, parent: cat ? cat.id : undefined,
        permissionOverwrites: overwrites, reason: '/staff-rooms',
      });
      out.push(`${ch} (created)`);
      if (w.key === 'staffcommands') {
        const msg = await ch.send({ embeds: [staff.cheatSheet()] }).catch(() => null);
        if (msg) await msg.pin().catch(() => {});
      }
      if (w.key === 'modlogs') {
        await ch.send('Moderation log. Bans, kicks, mutes, warnings, purges, auto mutes and removed links show up here.').catch(() => {});
      }
      if (w.key === 'serverlogs') {
        await ch.send('Server log. Joins, leaves, edited and deleted messages, nickname, role and channel changes, voice, invites and every staff command show up here.').catch(() => {});
      }
    }
  } catch (e) {
    console.error('staff-rooms:', e);
    return interaction.editReply({ content: `Stopped: ${e.message}. I need Manage Channels (or Administrator). Done so far: ${out.join(', ') || 'nothing'}.`, components: [] });
  }
  const note = staffRoles.length ? '' : '\nNo staff roles found (a role with Manage Messages, Manage Server or Administrator). Only admins can see these rooms until you add one.';
  return interaction.editReply({ content: `Done: ${out.join(', ')}.${note}\nGive me View Audit Log in Server Settings > Roles if you want the logs to show who did each thing.`, components: [] });
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was created.', components: [] });
}

module.exports = { data, execute, buttons: { 'rooms:confirm': confirm, 'rooms:cancel': cancel } };
