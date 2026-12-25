// /post rules | welcome | bug guide  -> posts (or refreshes) the fixed messages in their channels
const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const content = require('../content');
const { findChannel, findMemberRole, isStaff, say, ensureBotAccess, EPHEMERAL } = require('../util');
const { stats } = require('../roblox');
const logs = require('../logs');
const pings = require('../pings');

const data = new SlashCommandBuilder()
  .setName('post')
  .setDescription('Post the rules, welcome message or bug guide')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) =>
    o.setName('what').setDescription('Which message').setRequired(true).addChoices(
      { name: 'rules', value: 'rules' },
      { name: 'welcome', value: 'welcome' },
      { name: 'bug guide', value: 'bugs' },
      { name: 'everything', value: 'all' },
    ),
  );

// the small print under each message, which is also how the bot finds its own message again
const marker = (what) => `${config.studioName} · ${what === 'bugs' ? 'bug guide' : what}`;

function build(what, guild, open) {
  if (what === 'rules') {
    const lines = content.rules.map(([t, d], i) => `**${i + 1}. ${t}**\n${d}`);
    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle('Rules')
      .setDescription(lines.join('\n\n') + '\n\n**What happens if you break them**\n' + content.punishments)
      .setFooter({ text: marker(what) });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('rules:accept').setLabel('I read the rules').setStyle(ButtonStyle.Success),
    );
    return { embeds: [embed], components: findMemberRole(guild) ? [row] : [] };
  }
  if (what === 'welcome') {
    const embed = new EmbedBuilder()
      .setColor(config.color)
      .setTitle(`Welcome to ${config.studioName}`)
      .setDescription(content.welcome + (open ? '' : content.notOpenYet))
      .setFooter({ text: marker(what) });
    const row = new ActionRowBuilder();
    if (open) row.addComponents(new ButtonBuilder().setLabel(`Play ${config.game.full}`).setStyle(ButtonStyle.Link).setURL(config.game.gameUrl));
    row.addComponents(new ButtonBuilder().setLabel('Moft Studio group').setStyle(ButtonStyle.Link).setURL(config.groupUrl));
    return { embeds: [embed], components: [row] };
  }
  const embed = new EmbedBuilder()
    .setColor(0xff5f5f)
    .setTitle('How to report a bug')
    .setDescription(content.bugGuide)
    .setFooter({ text: marker(what) });
  return { embeds: [embed] };
}

// refreshOnly: update the message if it is there, never post a new one
async function publish(guild, what, { refreshOnly = false } = {}) {
  const channel = findChannel(guild, what);
  if (!channel) return `${what}: no ${what} channel found, run /check to see what I found`;
  if (!(await ensureBotAccess(channel))) {
    return `${what}: I can't write in ${channel}. Open the channel > Edit Channel > Permissions, add my role and allow Send Messages, Embed Links, Add Reactions, Read Message History (or give my role Administrator).`;
  }
  // before the first /studio the old message carries the old marker ("egg-rules")
  const mine = refreshOnly ? [marker(what)] : [marker(what), 'egg-' + what];
  const recent = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  const old = recent && recent.find((m) => m.author.id === guild.client.user.id && mine.includes(m.embeds[0]?.footer?.text));
  if (!old && refreshOnly) return `${what}: nothing to refresh`;
  // if Roblox doesn't answer, leave the Play button out rather than send people to a closed door
  const open = what === 'welcome' ? await stats().then((s) => s.open, () => false) : false;
  const payload = build(what, guild, open);
  const msg = old ? await old.edit(payload) : await channel.send(payload);
  if (what === 'bugs' && !msg.pinned) await msg.pin().catch(() => {});
  return `${what}: ${old ? 'updated' : 'posted'} in ${channel}`;
}

async function execute(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Only mods can do that.');
  await interaction.deferReply({ flags: EPHEMERAL });
  const what = interaction.options.getString('what');
  const list = what === 'all' ? ['welcome', 'rules', 'bugs'] : [what];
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
  const guild = interaction.guild;
  const role = findMemberRole(guild);
  if (!role) return say(interaction, 'There is no Member role yet. Tell a mod.');
  if (interaction.member.roles.cache.has(role.id)) return say(interaction, 'You are already in. Have fun.');
  try {
    logs.ignoreRoleFor(interaction.member.id);
    await interaction.member.roles.add(role, 'accepted the rules');
    logs.post(guild, { emoji: '✅', title: 'Accepted the rules', kind: 'join', fields: [['Member', logs.name(interaction.member)]] });
  } catch (e) {
    return say(interaction, 'I couldn\'t give you the role. Tell a mod (my role has to sit above Member).');
  }
  const general = findChannel(guild, 'general');
  const players = findChannel(guild, 'players');
  return say(interaction, `You're in, the rest of the server is open now.${general ? ` Say hi in ${general}.` : ''}${players ? ` Want people to stack with? ${players}.` : ''} Quietly, though. He's asleep.\n\nWant a ping for any of these? Press the ones you like.`, [pings.row(guild, interaction.member)].filter(Boolean));
}

module.exports = { data, execute, publish, buttons: { 'rules:accept': accept } };
