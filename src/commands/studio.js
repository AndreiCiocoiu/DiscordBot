// /studio -> turns the Egg Bowling server into the Moft Studio server, where people pick their games.
// Like /lock it first shows exactly what it will change and does nothing until you press Confirm.
//  1. renames the server to "Moft Studio" (if my role has Manage Server)
//  2. makes an "Egg Bowling" and a "Mine a Dino" role
//  3. moves the Egg Bowling channels (updates, codes, bugs, suggestions, trading...) into a 🥚 EGG BOWLING
//     category that only people with the Egg Bowling role see
//  4. makes a 🦖 MINE A DINO category with dino-updates, dino-codes, dino-chat, dino-bugs and dino-suggestions,
//     set up like their Egg Bowling twins, only for the Mine a Dino role
//  5. makes #pick-your-game under the rules with the game buttons, and re-posts the welcome message
// Shared channels (welcome, rules, general, staff rooms...) are left as they are.
// Running it again only does what's still missing.
const {
  SlashCommandBuilder, PermissionFlagsBits: P, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
} = require('discord.js');
const config = require('../config');
const { findChannel, findMemberRole, say, EPHEMERAL } = require('../util');
const { botAccess, isStaffRole } = require('../gate');
const games = require('../games');
const post = require('./post');
const logs = require('../logs');

const data = new SlashCommandBuilder()
  .setName('studio')
  .setDescription('Make this the Moft Studio server: people pick Egg Bowling and/or Mine a Dino')
  .setDefaultMemberPermissions(P.Administrator);

const DINO_CHANNELS = [
  // kind, name, twin (the Egg Bowling channel whose permissions it copies)
  ['updates', '📢-dino-updates', 'updates'],
  ['codes', '🎟️-dino-codes', 'codes'],
  ['chat', '💬-dino-chat', null],
  ['bugs', '🐛-dino-bugs', 'bugs'],
  ['suggestions', '💡-dino-suggestions', 'suggestions'],
];

const pending = new Set();

function findCategory(guild, name) {
  const want = name.toLowerCase().replace(/[^a-z ]/g, '').trim();
  return guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory
    && c.name.toLowerCase().replace(/[^a-z ]/g, '').trim() === want) || null;
}

// the Egg Bowling channels that move into its category
function eggChannels(guild) {
  const egg = config.games.egg;
  const out = new Map();
  for (const kind of Object.keys(egg.channels)) {
    const c = games.channel(guild, egg, kind);
    if (c) out.set(c.id, c);
  }
  for (const word of egg.extra) {
    const c = findChannel(guild, word);
    if (c) out.set(c.id, c);
  }
  const shared = ['welcome', 'rules', 'general', 'pick', 'modlogs', 'serverlogs', 'staffcommands', 'staffchat']
    .map((k) => findChannel(guild, k)).filter(Boolean).map((c) => c.id);
  for (const id of shared) out.delete(id);
  return [...out.values()];
}

async function plan(guild) {
  await guild.channels.fetch();
  await guild.roles.fetch();
  const me = guild.members.me;
  const egg = config.games.egg;
  const dino = config.games.dino;
  return {
    rename: guild.name !== config.studioName,
    canRename: me.permissions.has(P.ManageGuild),
    roles: games.list().filter((g) => !games.role(guild, g)),
    eggCat: findCategory(guild, egg.category),
    eggMove: eggChannels(guild),
    dinoCat: findCategory(guild, dino.category),
    dinoMake: DINO_CHANNELS.filter(([kind]) => !games.channel(guild, dino, kind)),
    pick: findChannel(guild, 'pick'),
    rules: findChannel(guild, 'rules'),
    member: findMemberRole(guild),
  };
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(P.Administrator)) return say(interaction, 'Admins only.');
  const guild = interaction.guild;
  const p = await plan(guild);
  if (!p.rules) return say(interaction, 'I can\'t find your rules channel, so I won\'t change anything. Run /check to see what I found.');
  const egg = config.games.egg;
  const dino = config.games.dino;
  pending.add(interaction.user.id);
  const text = [
    '**This is what I will do:**',
    p.rename ? (p.canRename ? `• Rename the server to **${config.studioName}**`
      : `• Rename the server to **${config.studioName}**: I can't (my role needs Manage Server), so do that one yourself in Server Settings`) : null,
    p.roles.length ? `• Make the ${p.roles.map((g) => `**${g.emoji} ${g.role}**`).join(' and ')} role${p.roles.length > 1 ? 's' : ''}` : null,
    p.eggMove.length
      ? `• Put ${p.eggMove.map((c) => '#' + c.name).join(', ')} in ${p.eggCat ? `the **${p.eggCat.name}**` : `a new **${egg.category}**`} category, only for people with the Egg Bowling role`
      : '• (No Egg Bowling channels found to move. Run /check.)',
    p.dinoMake.length ? `• Make ${p.dinoMake.map(([, n]) => '#' + n).join(', ')} in ${p.dinoCat ? `**${p.dinoCat.name}**` : `a new **${dino.category}**`} category, only for people with the Mine a Dino role` : null,
    p.pick ? `• Refresh the game buttons in ${p.pick}` : `• Make **#🎮-pick-your-game** under ${p.rules} with the game buttons (read only)`,
    '• Give everyone already here the Egg Bowling role, so nobody loses the channels they had',
    '• Re-post the welcome message for Moft Studio',
    '• Leave welcome, rules, general and the staff rooms as they are; staff and I keep seeing everything',
    '',
    'After the rules button, new people get the game buttons straight away. Running /studio again only does what\'s missing.',
  ].filter((x) => x !== null).join('\n');
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('studio:confirm').setLabel('Do it').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('studio:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({ content: text.slice(0, 1990), components: [row], flags: EPHEMERAL });
}

// a game-only channel: hidden from @everyone and Member, open to the game role, staff and me
async function gameOnly(channel, gameRole, memberRole, staff) {
  const guild = channel.guild;
  await botAccess(channel);
  for (const r of staff) await channel.permissionOverwrites.edit(r.id, { ViewChannel: true });
  await channel.permissionOverwrites.edit(gameRole.id, { ViewChannel: true });
  if (memberRole && channel.permissionOverwrites.cache.has(memberRole.id)) {
    await channel.permissionOverwrites.edit(memberRole.id, { ViewChannel: null });
  }
  await channel.permissionOverwrites.edit(guild.roles.everyone.id, { ViewChannel: false });
}

async function ensureCategory(guild, existing, name, gameRole, memberRole, staff) {
  let cat = existing;
  if (!cat) cat = await guild.channels.create({ name, type: ChannelType.GuildCategory, reason: 'Moft Studio: game category' });
  await gameOnly(cat, gameRole, memberRole, staff);
  return cat;
}

async function confirm(interaction) {
  if (!pending.delete(interaction.user.id)) {
    return interaction.update({ content: 'That preview expired. Run /studio again.', components: [] });
  }
  const guild = interaction.guild;
  const me = guild.members.me;
  await interaction.update({ content: 'Working on it...', components: [] });
  logs.quiet(5 * 60 * 1000);
  logs.post(guild, { emoji: '🎮', title: 'Moft Studio setup', kind: 'staff', fields: [['By', logs.name(interaction.member)], ['What', 'Game roles, game categories and the game picker']] });
  const progress = (t) => interaction.editReply({ content: t.slice(0, 1990), components: [] }).catch(() => {});
  const done = [];
  const problems = [];
  try {
    const p = await plan(guild);
    const staff = guild.roles.cache.filter((r) => r.id !== guild.roles.everyone.id && isStaffRole(r)).map((r) => r);

    // 1. the name
    if (p.rename && p.canRename) {
      try { await guild.setName(config.studioName, 'Moft Studio'); done.push(`Server renamed to ${config.studioName}`); } catch (e) { problems.push(`rename: ${e.message}`); }
    } else if (p.rename) problems.push(`Rename the server to ${config.studioName} yourself (my role has no Manage Server).`);

    // 2. the roles
    for (const g of p.roles) {
      await guild.roles.create({ name: g.role, color: g.color, mentionable: true, reason: 'Moft Studio: game role' });
      done.push(`Made the ${g.role} role`);
    }
    await guild.roles.fetch();
    const eggRole = games.role(guild, config.games.egg);
    const dinoRole = games.role(guild, config.games.dino);
    for (const r of [eggRole, dinoRole]) {
      if (r.position >= me.roles.highest.position) {
        return progress(`My role has to sit above ${r} in Server Settings > Roles. Drag "${me.roles.highest.name}" up and run /studio again.\n${done.join('\n')}`);
      }
    }

    // 3. everyone already here keeps their Egg Bowling channels
    await progress('Giving everyone already here the Egg Bowling role...');
    const members = await guild.members.fetch();
    let given = 0;
    for (const m of members.values()) {
      if (m.user.bot || m.roles.cache.has(eggRole.id)) continue;
      if (p.member && !m.roles.cache.has(p.member.id)) continue; // not past the rules yet: they'll pick
      try { logs.ignoreRoleFor(m.id); await m.roles.add(eggRole, 'Moft Studio: was already here for Egg Bowling'); given++; } catch (e) { /* counted below */ }
    }
    done.push(`Gave ${given} people the Egg Bowling role`);

    // 4. Egg Bowling category
    await progress('Setting up the Egg Bowling channels...');
    const eggCat = await ensureCategory(guild, p.eggCat, config.games.egg.category, eggRole, p.member, staff);
    let moved = 0;
    for (const c of p.eggMove) {
      try {
        if (c.parentId !== eggCat.id) await c.setParent(eggCat.id, { lockPermissions: false, reason: 'Moft Studio' });
        await gameOnly(c, eggRole, p.member, staff);
        moved++;
      } catch (e) { problems.push(`#${c.name}: ${e.message}`); }
    }
    done.push(`${moved} Egg Bowling channels are now only for the Egg Bowling role`);

    // 5. Mine a Dino category and channels, copying their Egg Bowling twin's settings (read only and so on)
    await progress('Making the Mine a Dino channels...');
    const dinoCat = await ensureCategory(guild, p.dinoCat, config.games.dino.category, dinoRole, p.member, staff);
    for (const [kind, name, twinKind] of DINO_CHANNELS) {
      let ch = games.channel(guild, config.games.dino, kind);
      try {
        if (!ch) {
          const twin = twinKind ? games.channel(guild, config.games.egg, twinKind) : null;
          const overwrites = twin ? twin.permissionOverwrites.cache.map((ow) => ({
            id: ow.id === eggRole.id ? dinoRole.id : ow.id, allow: ow.allow, deny: ow.deny, type: ow.type,
          })) : [];
          ch = await guild.channels.create({
            name, type: ChannelType.GuildText, parent: dinoCat.id, permissionOverwrites: overwrites,
            topic: `${config.games.dino.emoji} Mine a Dino ${kind}`, reason: 'Moft Studio: Mine a Dino channel',
          });
          done.push(`Made ${ch}`);
        } else if (ch.parentId !== dinoCat.id) {
          await ch.setParent(dinoCat.id, { lockPermissions: false, reason: 'Moft Studio' });
        }
        await gameOnly(ch, dinoRole, p.member, staff);
      } catch (e) { problems.push(`#${name}: ${e.message}`); }
    }

    // 6. #pick-your-game under the rules, read only, for everyone past the rules
    let pick = p.pick;
    if (!pick) {
      pick = await guild.channels.create({
        name: '🎮-pick-your-game', type: ChannelType.GuildText, parent: p.rules.parentId || undefined,
        position: p.rules.rawPosition + 1, topic: 'Pick which Moft Studio games you play', reason: 'Moft Studio: game picker',
      });
      done.push(`Made ${pick}`);
    }
    await botAccess(pick);
    const everyone = guild.roles.everyone.id;
    if (p.member) {
      await pick.permissionOverwrites.edit(everyone, { ViewChannel: false });
      await pick.permissionOverwrites.edit(p.member.id, { ViewChannel: true, ReadMessageHistory: true, SendMessages: false, AddReactions: false });
    } else {
      await pick.permissionOverwrites.edit(everyone, { ViewChannel: true, ReadMessageHistory: true, SendMessages: false, AddReactions: false });
    }
    for (const r of staff) await pick.permissionOverwrites.edit(r.id, { ViewChannel: true });

    // 7. the messages
    for (const w of ['pick', 'welcome', 'dinocodes']) {
      try { done.push(await post.publish(guild, w)); } catch (e) { problems.push(`${w}: ${e.message}`); }
    }

    return progress([
      '**Done.**', ...done.map((x) => '• ' + x),
      problems.length ? '\n**Needs a look:**' : null, ...problems.map((x) => '• ' + x),
      '\nPost Mine a Dino updates with `/update game:Mine a Dino`.',
    ].filter(Boolean).join('\n'));
  } catch (e) {
    console.error('studio failed:', e);
    return progress(`Stopped: ${e.message}\n${done.join('\n')}\nFix it and run /studio again, it carries on from where it stopped.`);
  }
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was changed.', components: [] });
}

module.exports = { data, execute, buttons: { 'studio:confirm': confirm, 'studio:cancel': cancel } };
