// /post rules | welcome | bugs   -> posts (or refreshes) the fixed messages in their channels
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const content = require('../content');
const { findChannel, findMemberRole, isStaff, say, ensureBotAccess, EPHEMERAL } = require('../util');
const logs = require('../logs');
const games = require('../games');

const data = new SlashCommandBuilder()
  .setName('post')
  .setDescription('Post the rules, welcome message or bug guide')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) =>
    o.setName('what').setDescription('Which message').setRequired(true).addChoices(
      { name: 'rules', value: 'rules' },
      { name: 'welcome', value: 'welcome' },
      { name: 'Egg Bowling codes', value: 'codes' },
      { name: 'Mine a Dino codes', value: 'dinocodes' },
      { name: 'game picker', value: 'pick' },
      { name: 'bug guide', value: 'bugs' },
      { name: 'everything', value: 'all' },
    ),
  );

function build(what, guild) {
  if (what === 'rules') {
    const lines = content.rules.map(([t, d], i) => `**${i + 1}. ${t}**\n${d}`);
    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle('Rules')
      .setDescription(lines.join('\n\n') + '\n\n**What happens if you break them**\n' + content.punishments)
      .setFooter({ text: 'egg-rules' });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('rules:accept').setLabel('I read the rules').setStyle(ButtonStyle.Success),
    );
    return { embeds: [embed], components: findMemberRole(guild) ? [row] : [] };
  }
  if (what === 'welcome') {
    const embed = new EmbedBuilder()
      .setColor(0x8c5cf6)
      .setTitle(`Welcome to ${config.studioName}`)
      .setDescription(content.welcome)
      .setFooter({ text: 'egg-welcome' });
    const row = new ActionRowBuilder().addComponents(
      ...games.list().map((g) => new ButtonBuilder().setLabel(`Play ${g.name}`).setEmoji(g.emoji).setStyle(ButtonStyle.Link).setURL(g.gameUrl)),
      new ButtonBuilder().setLabel('Moft Studio group').setStyle(ButtonStyle.Link).setURL(config.groupUrl),
    );
    return { embeds: [embed], components: [row] };
  }
  if (what === 'pick') return games.pickerMessage();
  if (what === 'codes' || what === 'dinocodes') {
    const dino = what === 'dinocodes';
    const g = dino ? config.games.dino : config.games.egg;
    const list = (dino ? content.dinoCodes : content.codes).map(([c, r]) => `\`${c}\`  ·  ${r}`).join('\n');
    const embed = new EmbedBuilder()
      .setColor(g.color)
      .setTitle(`${g.emoji} ${g.name} codes`)
      .setDescription(`${list}\n\n${dino ? content.dinoCodesHow : content.codesHow}`)
      .setFooter({ text: 'egg-' + what });
    return { embeds: [embed] };
  }
  const embed = new EmbedBuilder()
    .setColor(0xff5f5f)
    .setTitle('How to report a bug')
    .setDescription(content.bugGuide)
    .setFooter({ text: 'egg-bugs' });
  return { embeds: [embed] };
}

const target = { rules: 'rules', welcome: 'welcome', codes: 'codes', dinocodes: 'dinocodes', pick: 'pick', bugs: 'bugs' };

async function publish(guild, what) {
  const channel = findChannel(guild, target[what]);
  if (!channel) return `${what}: no ${target[what]} channel found, run /check to see what I found`;
  if (!(await ensureBotAccess(channel))) {
    return `${what}: I can't write in ${channel}. Open the channel > Edit Channel > Permissions, add my role and allow Send Messages, Embed Links, Add Reactions, Read Message History (or give my role Administrator).`;
  }
  const payload = build(what, guild);
  const marker = 'egg-' + what;
  const recent = await channel.messages.fetch({ limit: 30 }).catch(() => null);
  const old = recent && recent.find((m) => m.author.id === guild.client.user.id && m.embeds[0]?.footer?.text === marker);
  let msg;
  if (old) msg = await old.edit(payload);
  else msg = await channel.send(payload);
  if ((what === 'bugs' || what === 'pick') && !msg.pinned) await msg.pin().catch(() => {});
  return `${what}: ${old ? 'updated' : 'posted'} in ${channel}`;
}

async function execute(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Only mods can do that.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const what = interaction.options.getString('what');
  const list = what === 'all' ? ['welcome', 'rules', 'pick', 'codes', 'dinocodes', 'bugs'] : [what];
  const results = [];
  for (const w of list) {
    try {
      results.push(await publish(interaction.guild, w));
    } catch (e) {
      results.push(`${w}: failed (${e.message})`);
    }
  }
  return interaction.editReply(results.join('\n'));
}

// the green button under the rules
async function accept(interaction) {
  const role = findMemberRole(interaction.guild);
  if (!role) return say(interaction, 'There is no Member role yet. Tell a mod.');
  if (interaction.member.roles.cache.has(role.id)) return say(interaction, 'You are already in. Have fun.');
  try {
    logs.ignoreRoleFor(interaction.member.id);
    await interaction.member.roles.add(role, 'accepted the rules');
    logs.post(interaction.guild, { emoji: '✅', title: 'Accepted the rules', kind: 'join', fields: [['Member', logs.name(interaction.member)]] });
  } catch (e) {
    return say(interaction, 'I couldn\'t give you the role. Tell a mod (my role has to sit above Member).');
  }
  // last step: which games do they play? (the buttons are only for them)
  const fresh = await interaction.guild.members.fetch(interaction.member.id).catch(() => interaction.member);
  return interaction.reply({
    content: 'You are in! Last step: **which of our games do you play?** Pick one or both, you can change it any time in the pick-your-game channel.',
    components: [games.pickerButtons(fresh)],
    flags: EPHEMERAL,
  });
}

module.exports = { data, execute, publish, buttons: { 'rules:accept': accept } };
