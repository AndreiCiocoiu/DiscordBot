// /giveaway prize hours winners -> people press a button, the bot draws the winners when the time is up
const {
  SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');
const { randomInt } = require('crypto');
const config = require('../config');
const store = require('../store');
const { isStaff, say, ensureBotAccess, NO_ACCESS } = require('../util');
const { pingRole } = require('../pings');

const data = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription('Give something away in this channel')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) => o.setName('prize').setDescription('What they can win').setRequired(true).setMaxLength(150))
  .addNumberOption((o) => o.setName('hours').setDescription('How long it runs').setRequired(true).setMinValue(0.1).setMaxValue(720))
  .addIntegerOption((o) => o.setName('winners').setDescription('How many winners (default 1)').setMinValue(1).setMaxValue(20))
  .addBooleanOption((o) => o.setName('ping').setDescription('Ping the people who want giveaways (default yes)'));

const all = () => store.get('giveaways', {});

function look(g) {
  const e = new EmbedBuilder().setColor(config.color).setTitle(g.prize);
  const at = Math.floor(g.ends / 1000);
  if (!g.over) {
    e.setDescription(`Press the button to join.\nEnds <t:${at}:R> (<t:${at}:f>)\n${g.winners === 1 ? 'One winner' : `${g.winners} winners`}, drawn at random.`);
    return { embeds: [e], components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('giveaway').setLabel(`I'm in (${g.people.length})`).setStyle(ButtonStyle.Success))] };
  }
  e.setColor(0x95a5a6).setDescription(g.won.length ? `Won by ${g.won.map((id) => `<@${id}>`).join(', ')}\n${g.people.length} took part.` : 'It\'s over, and nobody took part.');
  return { embeds: [e], components: [] };
}

async function execute(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Staff only.');
  const channel = interaction.channel;
  if (!(await ensureBotAccess(channel))) return say(interaction, NO_ACCESS);
  const o = interaction.options;
  const g = { channel: channel.id, prize: o.getString('prize'), ends: Date.now() + o.getNumber('hours') * 3600000, winners: o.getInteger('winners') || 1, people: [], over: false };
  const role = o.getBoolean('ping') !== false ? pingRole(interaction.guild, 'giveaways') : null;
  const msg = await channel.send({ ...look(g), content: role ? `${role} giveaway!` : 'Giveaway!', allowedMentions: { roles: role ? [role.id] : [] } });
  store.set('giveaways', { ...all(), [msg.id]: g });
  return say(interaction, `It's running: ${msg.url}`);
}

async function join(interaction) {
  const g = all()[interaction.message.id];
  if (!g || g.over || Date.now() >= g.ends) return say(interaction, 'This one is over.');
  const at = g.people.indexOf(interaction.user.id);
  if (at < 0) g.people.push(interaction.user.id); else g.people.splice(at, 1);
  store.set('giveaways', all());
  await interaction.update(look(g));
  return interaction.followUp({ content: at < 0 ? 'You\'re in. Good luck! Press again to leave.' : 'You\'re out.', flags: 64 });
}

async function finish(guild) {
  const list = all();
  for (const [id, g] of Object.entries(list)) {
    if (g.over) { if (Date.now() - g.ends > 14 * 86400000) { delete list[id]; store.set('giveaways', list); } continue; }
    if (Date.now() < g.ends) continue;
    const pool = [];
    for (const p of g.people) if (await guild.members.fetch(p).catch(() => null)) pool.push(p); // still in the server?
    g.won = [];
    while (g.won.length < g.winners && pool.length) g.won.push(pool.splice(randomInt(pool.length), 1)[0]);
    g.over = true;
    store.set('giveaways', list); // first, so it can never be drawn twice
    const channel = guild.channels.cache.get(g.channel);
    const msg = channel && await channel.messages.fetch(id).catch(() => null);
    if (!msg) continue;
    await msg.edit(look(g));
    if (g.won.length) await msg.reply({ content: `${g.won.map((w) => `<@${w}>`).join(', ')} won **${g.prize}**! A mod will get in touch. We never ask for your password.`, allowedMentions: { users: g.won } });
  }
}

module.exports = { data, execute, finish, buttons: { giveaway: join } };
