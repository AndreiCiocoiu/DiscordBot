// /post rules | welcome | bugs   -> posts (or refreshes) the fixed messages in their channels
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const content = require('../content');
const { findChannel, findMemberRole, isStaff, say, ensureBotAccess, EPHEMERAL } = require('../util');
const logs = require('../logs');

const data = new SlashCommandBuilder()
  .setName('post')
  .setDescription('Post the rules, welcome message or bug guide')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) =>
    o.setName('what').setDescription('Which message').setRequired(true).addChoices(
      { name: 'rules', value: 'rules' },
      { name: 'welcome', value: 'welcome' },
      { name: 'codes', value: 'codes' },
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
      .setColor(config.color)
      .setTitle('Welcome to Egg Bowling')
      .setDescription(content.welcome)
      .setFooter({ text: 'egg-welcome' });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel('Play on Roblox').setStyle(ButtonStyle.Link).setURL(config.gameUrl),
      new ButtonBuilder().setLabel('Moft Studio group').setStyle(ButtonStyle.Link).setURL(config.groupUrl),
    );
    return { embeds: [embed], components: [row] };
  }
  if (what === 'codes') {
    const list = content.codes.map(([c, r]) => `\`${c}\`  ·  ${r}`).join('\n');
    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle('Codes')
      .setDescription(`${list}\n\n${content.codesHow}`)
      .setFooter({ text: 'egg-codes' });
    return { embeds: [embed] };
  }
  const embed = new EmbedBuilder()
    .setColor(0xff5f5f)
    .setTitle('How to report a bug')
    .setDescription(content.bugGuide)
    .setFooter({ text: 'egg-bugs' });
  return { embeds: [embed] };
}

const target = { rules: 'rules', welcome: 'welcome', codes: 'codes', bugs: 'bugs' };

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
  if (what === 'bugs' && !msg.pinned) await msg.pin().catch(() => {});
  return `${what}: ${old ? 'updated' : 'posted'} in ${channel}`;
}

async function execute(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Only mods can do that.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const what = interaction.options.getString('what');
  const list = what === 'all' ? ['welcome', 'rules', 'codes', 'bugs'] : [what];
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
  return say(interaction, 'You are in. The rest of the server is open now.');
}

module.exports = { data, execute, publish, buttons: { 'rules:accept': accept } };
