// /lfg -> "I want to play", with a button for people who come along
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const store = require('../store');
const { findChannel, say, ensureBotAccess } = require('../util');
const { pingRole } = require('../pings');
const { stats } = require('../roblox');

const data = new SlashCommandBuilder().setName('lfg').setDescription('Find people to play with')
  .addIntegerOption((o) => o.setName('minutes').setDescription('How long you\'ll be on (default 60)').setMinValue(15).setMaxValue(240));

const all = () => store.get('lfg', {});
const PING_EVERY = 30 * 60000;

function look(l) {
  const e = new EmbedBuilder().setColor(l.over ? 0x95a5a6 : config.color)
    .setDescription(l.over ? `<@${l.by}> was looking for people. That one is over.` : `<@${l.by}> wants to play **${config.game.full}** until <t:${Math.floor(l.ends / 1000)}:t>.\n${l.people.length ? `Coming along: ${l.people.map((p) => `<@${p}>`).join(', ')}` : 'Nobody yet. Who\'s coming?'}`);
  if (l.over) return { embeds: [e], components: [] };
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('lfg').setLabel('I\'m coming').setStyle(ButtonStyle.Success));
  if (l.open) row.addComponents(new ButtonBuilder().setLabel('Play').setStyle(ButtonStyle.Link).setURL(config.game.gameUrl));
  return { embeds: [e], components: [row] };
}

async function execute(interaction) {
  const channel = findChannel(interaction.guild, 'players');
  if (!channel || !(await ensureBotAccess(channel))) return say(interaction, 'There is no find-players channel I can write in. Tell a mod.');
  const mine = Object.values(all()).find((l) => !l.over && l.by === interaction.user.id && l.ends > Date.now());
  if (mine) return say(interaction, `You already have one running in ${channel}.`);
  await interaction.deferReply({ flags: 64 });
  const open = await stats().then((s) => s.open, () => false);
  const l = { by: interaction.user.id, channel: channel.id, ends: Date.now() + (interaction.options.getInteger('minutes') || 60) * 60000, people: [], over: false, open };
  // one ping in half an hour, however many people are looking
  const role = Date.now() - store.get('lfgPing', 0) > PING_EVERY ? pingRole(interaction.guild, 'players') : null;
  const msg = await channel.send({ ...look(l), content: role ? `${role}` : undefined, allowedMentions: { roles: role ? [role.id] : [] } });
  if (role) store.set('lfgPing', Date.now());
  store.set('lfg', { ...all(), [msg.id]: l });
  return interaction.editReply(`Posted: ${msg.url}`);
}

async function join(interaction) {
  const l = all()[interaction.message.id];
  if (!l || l.over || Date.now() >= l.ends) return say(interaction, 'That one is over. Start your own with /lfg.');
  if (l.by === interaction.user.id) return say(interaction, 'That\'s your own. Now wait for the others.');
  const at = l.people.indexOf(interaction.user.id);
  if (at < 0 && l.people.length >= 20) return say(interaction, 'That one is full.');
  if (at < 0) l.people.push(interaction.user.id); else l.people.splice(at, 1);
  store.set('lfg', all());
  return interaction.update(look(l));
}

async function finish(guild) {
  const list = all();
  for (const [id, l] of Object.entries(list)) {
    if (Date.now() < l.ends) continue;
    delete list[id];
    store.set('lfg', list);
    const msg = await guild.channels.cache.get(l.channel)?.messages.fetch(id).catch(() => null);
    if (msg) await msg.edit(look({ ...l, over: true }));
  }
}

module.exports = { data, execute, finish, buttons: { lfg: join } };
