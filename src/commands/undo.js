// /undo-setup -> removes the channels and categories that the first version of /setup created by mistake.
// It only looks at things created in the last 12 hours that have the exact names /setup used,
// shows you the list first, and deletes nothing until you press the button.
const {
  SlashCommandBuilder, PermissionFlagsBits, ChannelType, ActionRowBuilder,
  ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { say, EPHEMERAL } = require('../util');

const CHANNEL_NAMES = ['welcome', 'rules', 'updates', 'chat', 'showcase', 'trading', 'suggestions', 'off-topic', 'bugs', 'mods'];
const CATEGORY_NAMES = ['start here', 'community', 'help', 'staff'];
const WINDOW = 12 * 60 * 60 * 1000;

const data = new SlashCommandBuilder()
  .setName('undo-setup')
  .setDescription('Remove the extra channels the old /setup created')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

const pending = new Map(); // userId -> [channel ids]

function candidates(guild) {
  const now = Date.now();
  const fresh = (c) => now - c.createdTimestamp < WINDOW;
  const chans = guild.channels.cache.filter(
    (c) => c.type === ChannelType.GuildText && fresh(c) && CHANNEL_NAMES.includes(c.name),
  );
  const doomed = new Set(chans.map((c) => c.id));
  // a category only goes if it is new, has a /setup name, and nothing else is left inside it
  const cats = guild.channels.cache.filter(
    (c) =>
      c.type === ChannelType.GuildCategory &&
      fresh(c) &&
      CATEGORY_NAMES.includes(c.name.toLowerCase()) &&
      guild.channels.cache.filter((k) => k.parentId === c.id && !doomed.has(k.id)).size === 0,
  );
  return { chans: [...chans.values()], cats: [...cats.values()] };
}

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return say(interaction, 'Admins only.');
  await interaction.guild.channels.fetch();
  const { chans, cats } = candidates(interaction.guild);
  if (!chans.length && !cats.length) return say(interaction, 'Nothing to remove. I found no new channels with those names.');
  pending.set(interaction.user.id, [...chans, ...cats].map((c) => c.id));
  const list = [
    ...chans.map((c) => `#${c.name}`),
    ...cats.map((c) => `category ${c.name}`),
  ].join('\n');
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('undo:confirm').setLabel('Delete these').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('undo:cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({
    content: `These were created in the last 12 hours and look like they came from the old /setup:\n\`\`\`\n${list}\n\`\`\`\nDelete them? Your own channels (welcome, rules, bug-reports and so on) are not on this list.`,
    components: [row],
    flags: EPHEMERAL,
  });
}

async function confirm(interaction) {
  const ids = pending.get(interaction.user.id);
  pending.delete(interaction.user.id);
  if (!ids) return interaction.update({ content: 'That list expired. Run /undo-setup again.', components: [] });
  let n = 0;
  // channels first, then the categories they were in
  const items = ids.map((id) => interaction.guild.channels.cache.get(id)).filter(Boolean);
  items.sort((a, b) => (a.type === ChannelType.GuildCategory) - (b.type === ChannelType.GuildCategory));
  for (const c of items) {
    try { await c.delete('removing channels the old /setup made'); n++; } catch (e) { /* skip */ }
  }
  return interaction.update({ content: `Deleted ${n} of ${items.length}.`, components: [] });
}

async function cancel(interaction) {
  pending.delete(interaction.user.id);
  return interaction.update({ content: 'Cancelled. Nothing was deleted.', components: [] });
}

module.exports = { data, execute, buttons: { 'undo:confirm': confirm, 'undo:cancel': cancel } };
