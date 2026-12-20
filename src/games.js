// Moft Studio's games: Egg Bowling and Mine a Dino.
// Everyone picks which games they play (buttons in #pick-your-game, and right after accepting the rules).
// Each game has a role; its channels only show for people with that role.
const {
  EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const config = require('./config');
const { findChannel, findMemberRole, EPHEMERAL } = require('./util');
const logs = require('./logs');

const list = () => Object.values(config.games);
const get = (id) => config.games[id] || null;

// the game's role, matched by name so "🥚 Egg Bowling" or "Egg Bowling" both work
function role(guild, game) {
  const envId = process.env[`ROLE_${game.id.toUpperCase()}`];
  if (envId && guild.roles.cache.get(envId)) return guild.roles.cache.get(envId);
  const want = game.role.toLowerCase();
  return guild.roles.cache.find((r) => r.name.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() === want) || null;
}

// one of the game's channels: 'updates', 'codes', 'bugs', 'suggestions', 'chat'
function channel(guild, game, kind) {
  const key = game.channels[kind];
  return key ? findChannel(guild, key) : null;
}

function pickerButtons(member) {
  const row = new ActionRowBuilder();
  for (const g of list()) {
    const r = member ? role(member.guild, g) : null;
    const has = !!(r && member.roles.cache.has(r.id));
    row.addComponents(
      new ButtonBuilder()
        .setCustomId('game:' + g.id)
        .setLabel(has ? `${g.name} ✓` : g.name)
        .setEmoji(g.emoji)
        .setStyle(has ? ButtonStyle.Success : ButtonStyle.Secondary),
    );
  }
  row.addComponents(new ButtonBuilder().setCustomId('game:all').setLabel('Both').setEmoji('🎮').setStyle(ButtonStyle.Primary));
  return row;
}

// the message in #pick-your-game
function pickerMessage() {
  const lines = list().map((g) => `${g.emoji} **${g.name}**: updates, codes, bug reports and chat for ${g.full}`);
  const embed = new EmbedBuilder()
    .setColor(0x8c5cf6)
    .setTitle('🎮 Pick your games')
    .setDescription(
      'Which of our games do you play? Press a button to see its channels.\n\n' + lines.join('\n') +
      '\n\nPress a game again to hide it. You can change it any time.',
    )
    .setFooter({ text: 'egg-pick' });
  return { embeds: [embed], components: [pickerButtons(null)] };
}

// what someone has picked, in words
function summary(member) {
  const on = list().filter((g) => {
    const r = role(member.guild, g);
    return r && member.roles.cache.has(r.id);
  });
  if (!on.length) return 'You haven\'t picked a game yet, so you only see the shared channels.';
  const where = on.map((g) => {
    const up = channel(member.guild, g, 'updates');
    return `${g.emoji} **${g.name}**${up ? ` (start in ${up})` : ''}`;
  });
  return 'You now see: ' + where.join(' and ') + '.';
}

// pressing a game button: on/off. "Both": on for all.
async function press(interaction) {
  const id = interaction.customId.split(':')[1];
  const member = interaction.member;
  const guild = interaction.guild;
  const memberRole = findMemberRole(guild);
  if (memberRole && !member.roles.cache.has(memberRole.id)) {
    return interaction.reply({ content: 'Accept the rules first (the green button in the rules channel), then pick your games.', flags: EPHEMERAL });
  }
  const games = id === 'all' ? list() : [get(id)].filter(Boolean);
  const missing = games.filter((g) => !role(guild, g));
  if (missing.length) {
    return interaction.reply({ content: `There's no ${missing.map((g) => g.name).join(' / ')} role yet. Tell a mod to run /studio.`, flags: EPHEMERAL });
  }
  try {
    for (const g of games) {
      const r = role(guild, g);
      const has = member.roles.cache.has(r.id);
      logs.ignoreRoleFor(member.id);
      if (id === 'all') { if (!has) await member.roles.add(r, 'picked their games'); }
      else if (has) await member.roles.remove(r, 'unpicked a game');
      else await member.roles.add(r, 'picked a game');
    }
  } catch (e) {
    return interaction.reply({ content: 'I couldn\'t change your roles. Tell a mod (my role has to sit above the game roles).', flags: EPHEMERAL });
  }
  const fresh = await guild.members.fetch(member.id).catch(() => member);
  const payload = { content: summary(fresh), components: [pickerButtons(fresh)], flags: EPHEMERAL };
  // the buttons under someone's own private message just update in place; the public panel gets a new private reply
  if (interaction.message && interaction.message.flags.has(EPHEMERAL)) {
    return interaction.update({ content: payload.content, components: payload.components });
  }
  return interaction.reply(payload);
}

const buttons = { 'game:all': press };
for (const g of list()) buttons['game:' + g.id] = press;

module.exports = { list, get, role, channel, pickerButtons, pickerMessage, summary, buttons };
