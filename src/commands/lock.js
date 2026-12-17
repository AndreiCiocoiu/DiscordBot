// /lock -> new people only see #welcome and #rules until they press the green button under the rules.
// It shows exactly what it will change and does nothing until you press Confirm. /unlock undoes it.
const {
  SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const config = require('../config');
const { say, EPHEMERAL } = require('../util');
const { plan, botAccess, names, findMemberRole } = require('../gate');
const post = require('./post');
const logs = require('../logs');

const data = new SlashCommandBuilder()
  .setName('lock')
  .setDescription('Hide the server until people accept the rules')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const pending = new Set(); // user ids that were shown the preview

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return say(interaction, 'Admins only.');
  const guild = interaction.guild;
  const p = await plan(guild);
  if (!p.welcome || !p.rules) {
    return say(interaction, 'I can\'t find your welcome and rules channels, so I won\'t lock anything. Run /check to see what I found.');
  }
  const role = findMemberRole(guild);
  pending.add(interaction.user.id);
  const text = [
    '**This is what I will do:**',
    role ? `• Use your existing ${role} role` : `• Create a **${config.memberRole}** role`,
    `• Give it to everyone already in the server (${guild.memberCount} people), so nobody gets locked out`,
    `• Hide ${p.hide.length} channels from anyone without it: ${names(p.hide)}`,
    p.skip.length ? `• Not touch ${p.skip.length} channels that are already private: ${names(p.skip)}` : null,
    `• Keep ${p.rules} and ${p.welcome} visible to everybody, read only`,
    `• Let your staff roles and me keep seeing everything`,
    '• Re-post the rules with the green "I read the rules" button',
    '',
    'New people press the button and the rest opens up. /unlock puts it all back.',
  ].filter((x) => x !== null).join('\n');
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('lock:confirm').setLabel('Lock it').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('lock:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({ content: text.slice(0, 1990), components: [row], flags: EPHEMERAL });
}

async function confirm(interaction) {
  if (!pending.delete(interaction.user.id)) {
    return interaction.update({ content: 'That preview expired. Run /lock again.', components: [] });
  }
  const guild = interaction.guild;
  const me = guild.members.me;
  await interaction.update({ content: 'Working on it...', components: [] });
  logs.quiet(5 * 60 * 1000); // don't write a log line for every role and channel this changes
  logs.post(guild, { emoji: '🔒', title: 'Server locked', kind: 'staff', fields: [['By', logs.name(interaction.member)], ['What', 'Channels hidden until people accept the rules']] });
  const progress = (t) => interaction.editReply({ content: t, components: [] }).catch(() => {});
  try {
    // 1. the role
    let role = findMemberRole(guild);
    if (!role) role = await guild.roles.create({ name: config.memberRole, reason: 'rules gate' });
    if (role.position >= me.roles.highest.position) {
      return progress(`My role has to sit above ${role} in Server Settings > Roles. Drag "${me.roles.highest.name}" up and run /lock again. Nothing was changed.`);
    }

    // 2. everyone already here gets it
    await progress('Giving everyone already here the Member role...');
    const members = await guild.members.fetch();
    let given = 0;
    let failed = 0;
    for (const m of members.values()) {
      if (m.user.bot || m.roles.cache.has(role.id)) continue;
      try { await m.roles.add(role, 'rules gate: already in the server'); given++; } catch (e) { failed++; }
    }
    if (failed > 0) {
      return progress(`${failed} people couldn't be given the role, so I stopped before hiding anything (they would be locked out). Make sure my role is above ${role} and run /lock again.`);
    }

    // 3. hide the channels
    await progress(`Gave ${given} people the role. Hiding channels...`);
    const p = await plan(guild);
    let hidden = 0;
    for (const c of p.hide) {
      try {
        await botAccess(c);
        for (const r of p.staff) await c.permissionOverwrites.edit(r.id, { ViewChannel: true });
        await c.permissionOverwrites.edit(role.id, { ViewChannel: true });
        await c.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
        hidden++;
      } catch (e) {
        console.warn(`lock: could not change #${c.name}: ${e.message}`);
      }
    }

    // 4. welcome + rules: everyone sees them, nobody chats there
    for (const c of p.open) {
      try {
        await botAccess(c);
        await c.permissionOverwrites.edit(guild.roles.everyone.id, {
          ViewChannel: true, ReadMessageHistory: true, SendMessages: false, AddReactions: false,
        });
      } catch (e) {
        console.warn(`lock: could not open #${c.name}: ${e.message}`);
      }
    }

    // 5. rules message with the button, welcome text
    const notes = [];
    for (const w of ['rules', 'welcome']) {
      try { notes.push(await post.publish(guild, w)); } catch (e) { notes.push(`${w}: failed (${e.message})`); }
    }
    const skipped = p.hide.length - hidden;
    return progress([
      `Done. ${hidden} channels hidden, ${given} people kept their access.`,
      skipped ? `${skipped} channels couldn't be changed. Check my role has Manage Channels (or Administrator).` : null,
      ...notes,
    ].filter(Boolean).join('\n'));
  } catch (e) {
    console.error('lock failed:', e);
    return progress(`Stopped: ${e.message}. Run /check, then try again. Anything already changed can be undone with /unlock.`);
  }
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was changed.', components: [] });
}

module.exports = { data, execute, buttons: { 'lock:confirm': confirm, 'lock:cancel': cancel } };
