// /studio -> builds the Moft Studio server around the game in src/config.js, and takes the old games away.
// It first shows exactly what it will change and does nothing until you press a button.
//  1. makes the game's category and channels (only what's missing), for everyone past the rules
//  2. changes my profile picture, refreshes the rules, welcome message, bug guide and staff list
//  3. last, once all of that worked: the old games' channels, game picker and roles are either deleted,
//     or moved to a hidden 📦 ARCHIVE category, whichever button you press
// Shared channels (welcome, rules, general, staff rooms...) stay as they are.
const {
  SlashCommandBuilder, PermissionFlagsBits: P, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
} = require('discord.js');
const path = require('path');
const config = require('../config');
const { findChannel, findMemberRole, letters, say, EPHEMERAL } = require('../util');
const { isStaffRole } = require('../gate');
const { pingRole } = require('../pings');
const post = require('./post');
const staffCmd = require('./staff');
const logs = require('../logs');

const AVATAR = path.join(__dirname, '..', '..', 'assets', 'avatar-dad.png');

const data = new SlashCommandBuilder()
  .setName('studio')
  .setDescription(`Build the server around ${config.game.full} and remove the old games`)
  .setDefaultMemberPermissions(P.Administrator);

// userId -> what the preview showed. Only the things on that list are ever removed.
const pending = new Map();
const EXPIRES = 10 * 60 * 1000;

function findCategory(guild, name) {
  return guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && letters(c.name) === letters(name)) || null;
}

async function plan(guild) {
  await guild.channels.fetch();
  await guild.roles.fetch();
  const { retired, game } = config;
  const cats = retired.categories.map((n) => findCategory(guild, n)).filter(Boolean);
  const catIds = new Set(cats.map((c) => c.id));
  const old = [...guild.channels.cache.values()].filter((c) => !c.isThread() && c.type !== ChannelType.GuildCategory
    && (catIds.has(c.parentId) || retired.channels.some((n) => letters(c.name) === letters(n))));
  const roles = [...guild.roles.cache.values()].filter((r) => !r.managed && retired.roles.some((n) => letters(r.name) === letters(n)));
  return {
    cat: findCategory(guild, game.category),
    make: game.rooms.filter((r) => !findChannel(guild, r.key)),
    rules: findChannel(guild, 'rules'),
    member: findMemberRole(guild),
    makeStaff: config.staffRooms.filter((r) => !findChannel(guild, r.key)),
    makeRoles: config.pings.filter((x) => !pingRole(guild, x.id)),
    cats, old, roles,
  };
}

// has somebody (not a bot) written in here? Those are worth a second look before deleting.
async function hasPosts(channel) {
  if (!channel.isTextBased()) return false;
  const recent = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  return !recent || recent.some((m) => !m.author.bot); // can't read it: say so rather than stay quiet
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(P.Administrator)) return say(interaction, 'Admins only.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const guild = interaction.guild;
  const p = await plan(guild);
  if (!p.rules) return interaction.editReply('I can\'t find your rules channel, so I won\'t change anything. Run /check to see what I found.');
  const { game } = config;
  const written = [];
  for (const c of p.old) if (await hasPosts(c)) written.push(c);
  const removing = p.old.length + p.cats.length + p.roles.length > 0;
  pending.set(interaction.user.id, {
    at: Date.now(), channels: p.old.map((c) => c.id), cats: p.cats.map((c) => c.id), roles: p.roles.map((r) => r.id),
  });
  const text = [
    '**New**',
    p.make.length
      ? `• ${p.cat ? `In **${p.cat.name}**` : `A **${game.category}** category with`}: ${p.make.map((r) => '#' + r.name).join(', ')}`
      : `• All the ${game.name} channels are already there`,
    p.makeStaff.length ? `• Only for staff: ${p.makeStaff.map((r) => '#' + r.name + (r.adminsOnly ? ' (admins only)' : '')).join(', ')}` : null,
    p.makeRoles.length ? `• Roles people can pick for pings: ${p.makeRoles.map((x) => x.role).join(', ')}` : null,
    '• New profile picture for me, and fresh rules, welcome message and bug guide',
    removing ? '\n**Old**' : null,
    p.old.length ? `• ${p.old.length} channels go: ${p.old.map((c) => '#' + c.name).join(', ')}` : null,
    p.cats.length ? `• Categories: ${p.cats.map((c) => c.name).join(', ')}` : null,
    p.roles.length ? `• Roles: ${p.roles.map((r) => r.name).join(', ')}` : null,
    written.length ? `• ⚠️ People have written in ${written.join(', ')}. Deleting takes those messages too.` : null,
    '\nEverything else stays as it is.',
    removing ? '**Delete can\'t be undone.** "Keep hidden" moves the old channels to a hidden archive only staff can see, and leaves the old roles.' : null,
  ].filter((x) => x !== null).join('\n');
  const row = new ActionRowBuilder();
  if (removing) {
    row.addComponents(
      new ButtonBuilder().setCustomId('studio:delete').setLabel('Do it, delete the old ones').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('studio:keep').setLabel('Do it, keep old ones hidden').setStyle(ButtonStyle.Primary),
    );
  } else row.addComponents(new ButtonBuilder().setCustomId('studio:keep').setLabel('Do it').setStyle(ButtonStyle.Success));
  row.addComponents(new ButtonBuilder().setCustomId('studio:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary));
  return interaction.editReply({ content: text.slice(0, 1990), components: [row] });
}

const BOT_ALLOW = [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.AttachFiles, P.AddReactions, P.ReadMessageHistory, P.ManageMessages];

// who can see and write: everyone past the rules (or everybody, if there is no Member role)
function access(guild, member, staff, readOnly) {
  const everyone = guild.roles.everyone.id;
  const see = [P.ViewChannel, P.ReadMessageHistory, P.AddReactions];
  const write = [P.SendMessages, P.EmbedLinks, P.AttachFiles];
  const people = readOnly ? { allow: see, deny: [P.SendMessages] } : { allow: [...see, ...write], deny: [] };
  return [
    ...(member ? [{ id: everyone, deny: [P.ViewChannel] }, { id: member.id, ...people }] : [{ id: everyone, ...people }]),
    ...staff.map((r) => ({ id: r.id, allow: [...see, ...write] })),
    { id: guild.members.me.id, allow: BOT_ALLOW },
  ];
}

async function run(interaction, remove) {
  const shown = pending.get(interaction.user.id);
  pending.delete(interaction.user.id);
  if (!shown || Date.now() - shown.at > EXPIRES) {
    return interaction.update({ content: 'That preview expired. Run /studio again.', components: [] });
  }
  const guild = interaction.guild;
  const { game } = config;
  await interaction.update({ content: 'Working on it...', components: [] });
  logs.quiet(5 * 60 * 1000);
  const progress = (t) => interaction.editReply({ content: t.slice(0, 1990), components: [] }).catch(() => {});
  const done = [];
  const problems = [];
  try {
    const p = await plan(guild);
    const staff = [...guild.roles.cache.values()].filter((r) => r.id !== guild.roles.everyone.id && isStaffRole(r));

    // 1. the category, right under the one #general is in
    let cat = p.cat;
    if (!cat) {
      cat = await guild.channels.create({
        name: game.category, type: ChannelType.GuildCategory, permissionOverwrites: access(guild, p.member, staff, false), reason: '/studio',
      });
      const above = findChannel(guild, 'general')?.parent;
      if (above) await cat.setPosition(above.position + 1, { reason: '/studio' }).catch((e) => problems.push(`moving the category: ${e.message}`));
      done.push(`Made ${cat.name}`);
    }
    for (const r of p.make) {
      const ch = await guild.channels.create({
        name: r.name, type: ChannelType.GuildText, parent: cat.id, topic: r.topic,
        permissionOverwrites: access(guild, p.member, staff, r.readOnly), reason: '/studio',
      });
      done.push(`Made ${ch}`);
    }

    for (const r of p.makeStaff) {
      const ch = await guild.channels.create({
        name: r.name, type: ChannelType.GuildText, parent: findChannel(guild, 'staffchat')?.parentId || null, topic: r.topic, reason: '/studio',
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
          ...(r.adminsOnly ? [] : staff.map((x) => ({ id: x.id, allow: [P.ViewChannel, P.ReadMessageHistory, P.SendMessages] }))),
          { id: guild.members.me.id, allow: BOT_ALLOW },
        ],
      });
      done.push(`Made ${ch}`);
    }
    for (const x of p.makeRoles) {
      const role = await guild.roles.create({ name: x.role, permissions: [], mentionable: false, reason: '/studio' });
      done.push(`Made the ${role.name} role`);
    }

    // 2. my face and the messages
    try { await guild.client.user.setAvatar(AVATAR); done.push('Changed my profile picture'); } catch (e) { problems.push(`profile picture: ${e.message}`); }
    for (const w of ['rules', 'welcome', 'bugs']) {
      try { done.push(await post.publish(guild, w)); } catch (e) { problems.push(`${w}: ${e.message}`); }
    }
    await refreshStaffList(guild).catch((e) => problems.push(`staff list: ${e.message}`));
  } catch (e) {
    console.error('studio failed:', e);
    return progress(`Stopped: ${e.message}\nNothing old was removed.\n${done.join('\n')}\nFix it and run /studio again, it carries on from where it stopped.`);
  }

  // 3. the old games: only what the preview showed
  await progress('The new channels are up. Now the old ones...');
  const get = (id) => guild.channels.cache.get(id);
  const channels = shown.channels.map(get).filter(Boolean);
  const cats = shown.cats.map(get).filter(Boolean);
  let gone = 0;
  if (remove) {
    for (const c of channels) try { await c.delete('/studio: old game'); gone++; } catch (e) { problems.push(`#${c.name}: ${e.message}`); }
    for (const c of cats) {
      // somebody made a new channel in there since the preview: leave it alone
      if (guild.channels.cache.some((k) => k.parentId === c.id)) { problems.push(`${c.name} isn't empty, so I left it`); continue; }
      try { await c.delete('/studio: old game'); } catch (e) { problems.push(`${c.name}: ${e.message}`); }
    }
    for (const id of shown.roles) {
      const r = guild.roles.cache.get(id);
      if (r) try { await r.delete('/studio: old game'); done.push(`Deleted the ${r.name} role`); } catch (e) { problems.push(`role ${r.name}: ${e.message}`); }
    }
    if (gone) done.push(`Deleted ${gone} old channels`);
  } else if (channels.length) {
    try {
      const staff = [...guild.roles.cache.values()].filter((r) => r.id !== guild.roles.everyone.id && isStaffRole(r));
      const hidden = [
        { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
        ...staff.map((r) => ({ id: r.id, allow: [P.ViewChannel, P.ReadMessageHistory] })),
        { id: guild.members.me.id, allow: BOT_ALLOW },
      ];
      const box = findCategory(guild, config.archive)
        || await guild.channels.create({ name: config.archive, type: ChannelType.GuildCategory, permissionOverwrites: hidden, reason: '/studio' });
      for (const c of channels) {
        // hide it first, so it is never open in between
        try { await c.permissionOverwrites.set(hidden, '/studio: archive'); await c.setParent(box.id, { lockPermissions: false, reason: '/studio' }); gone++; } catch (e) { problems.push(`#${c.name}: ${e.message}`); }
      }
      for (const c of cats) {
        if (guild.channels.cache.some((k) => k.parentId === c.id)) continue;
        try { await c.delete('/studio: empty old category'); } catch (e) { problems.push(`${c.name}: ${e.message}`); }
      }
      if (gone) done.push(`Moved ${gone} old channels to ${box.name}`);
    } catch (e) { problems.push(`archive: ${e.message}`); }
  }
  logs.post(guild, { emoji: '😴', title: 'Moft Studio setup', kind: 'staff', fields: [['By', logs.name(interaction.member)], ['Game', game.full], ['Old channels', gone ? `${gone} ${remove ? 'deleted' : 'archived'}` : 'none']] });
  return progress([
    '**Done.**', ...done.map((x) => '• ' + x),
    problems.length ? '\n**Needs a look:**' : null, ...problems.map((x) => '• ' + x),
  ].filter(Boolean).join('\n'));
}

// the pinned list in #staff-commands
async function refreshStaffList(guild) {
  const ch = findChannel(guild, 'staffcommands');
  if (!ch) return;
  const sheet = staffCmd.cheatSheet();
  const recent = await ch.messages.fetch({ limit: 100 });
  const old = recent.find((m) => m.author.id === guild.client.user.id && m.embeds[0]?.title === sheet.data.title);
  if (old) await old.edit({ embeds: [sheet] });
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was changed.', components: [] });
}

module.exports = {
  data,
  execute,
  buttons: { 'studio:delete': (i) => run(i, true), 'studio:keep': (i) => run(i, false), 'studio:cancel': cancel },
};
