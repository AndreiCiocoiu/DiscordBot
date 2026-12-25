// /stack -> the little version of the game, in #stack-on-dad. Everybody builds one pile together.
// A small thing is 1 point, a big thing 3, but big things are louder. Whoever wakes him up loses the points from this pile and gets thrown out.
const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config');
const store = require('../store');
const { findChannel, say, ensureBotAccess } = require('../util');
const { pileCard, awakeCard, ITEMS } = require('../stackcard');

const SMALL = ['Cushion', 'Book', 'Duck', 'Teddy', 'Cat', 'Cone', 'Plunger', 'Clock', 'Pizza'];
const BIG = ['Fridge', 'Toilet', 'Watermelon', 'Toaster', 'Guitar', 'Plant', 'Pan'];
const POINTS = { small: 1, big: 3 };
const ALONE = 5 * 60000; // nobody else around? Then you may go again after this

const data = new SlashCommandBuilder().setName('stack').setDescription('Put things on Dad together. Don\'t wake him.')
  .addSubcommand((s) => s.setName('play').setDescription('Show the pile'))
  .addSubcommand((s) => s.setName('top').setDescription('Who is best at it'));

const fresh = () => ({ pile: [], last: null, at: 0, earned: {}, message: null });
const state = () => store.get('stack', { game: fresh(), people: {}, record: 0 });

// the first two things never wake him
function risk(size, height) {
  if (height < 2) return 0;
  return Math.min(0.7, (0.03 + 0.018 * (height - 1)) * (size === 'big' ? 2.2 : 1));
}
const MOODS = [[4, 'He\'s fast asleep.'], [8, 'He\'s snoring.'], [12, 'He mumbled something.'], [16, 'One eye just moved.'], [Infinity, 'He\'s hardly asleep any more.']];
const mood = (height) => MOODS.find(([h]) => height < h)[1];

const buttons = () => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('stack:small').setLabel('Something small (1 point)').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('stack:big').setLabel('Something big (3 points)').setStyle(ButtonStyle.Danger),
);

async function board(channel, s, note) {
  const { game } = s;
  const png = await pileCard(game.pile, mood(game.pile.length));
  const e = new EmbedBuilder().setColor(config.color).setImage('attachment://pile.jpg')
    .setDescription(note || 'Put something on him. Nobody goes twice in a row.')
    .setFooter({ text: s.record ? `Highest pile ever: ${s.record}` : 'No record yet' });
  const before = game.message;
  const msg = await channel.send({ embeds: [e], files: [new AttachmentBuilder(png, { name: 'pile.jpg' })], components: [buttons()], allowedMentions: { parse: [] } });
  game.message = msg.id;
  store.set('stack', s);
  if (before) channel.messages.delete(before).catch(() => {}); // only the newest pile stays
  return msg;
}

let turn = Promise.resolve(); // one at a time, however many people press at once
function inTurn(job) {
  const mine = turn.then(job);
  turn = mine.catch(() => {});
  return mine;
}

async function execute(interaction) {
  if (interaction.options.getSubcommand() === 'top') return top(interaction);
  const channel = findChannel(interaction.guild, 'stack');
  if (!channel || !(await ensureBotAccess(channel))) return say(interaction, 'There is no stack-on-dad channel yet. A mod has to run /studio.');
  await interaction.deferReply({ flags: 64 });
  const msg = await inTurn(() => board(channel, state()));
  return interaction.editReply(`Here's the pile: ${msg.url}`);
}

async function press(interaction) {
  const size = interaction.customId.split(':')[1];
  if (!POINTS[size]) return null;
  return inTurn(async () => {
    const s = state();
    const { game } = s;
    const me = interaction.user.id;
    if (interaction.message.id !== game.message) return say(interaction, 'That\'s an old pile. The newest one is further down, or use /stack play.');
    if (game.last === me && Date.now() - game.at < ALONE) return say(interaction, `Let somebody else go first. Nobody there? Then you can go again <t:${Math.ceil((game.at + ALONE) / 1000)}:R>.`);
    await interaction.deferUpdate();
    const person = s.people[me] = s.people[me] || { points: 0, out: 0, placed: 0 };
    const name = interaction.member.displayName;
    const wakes = Math.random() < risk(size, game.pile.length);
    const list = (size === 'big' ? BIG : SMALL).filter((id) => id !== game.pile[game.pile.length - 1]?.id);
    const id = list[Math.floor(Math.random() * list.length)];
    const thing = ITEMS[id].name.toLowerCase().replace(/^the /, '');
    const { channel } = interaction;
    if (wakes) {
      const lost = game.earned[me] || 0;
      person.points -= lost;
      person.out++;
      const count = game.pile.length;
      const old = game.message;
      const e = new EmbedBuilder().setColor(0xe74c3c).setImage('attachment://awake.jpg')
        .setDescription(`${interaction.user} tried to add the ${thing}, and Dad woke up.${lost ? ` ${lost} ${lost === 1 ? 'point' : 'points'} gone.` : ''}${count > 0 && count >= s.record ? '\nStill, that was the highest pile ever.' : ''}`);
      const png = await awakeCard({ name, avatarUrl: interaction.member.displayAvatarURL({ extension: 'png', size: 256 }), count });
      s.game = fresh();
      s.game.last = me;
      s.game.at = Date.now();
      s.game.message = old; // the new pile takes its place
      store.set('stack', s);
      await channel.send({ embeds: [e], files: [new AttachmentBuilder(png, { name: 'awake.jpg' })], allowedMentions: { parse: [] } });
      return board(channel, s, 'He went back to sleep. A new pile!');
    }
    game.pile.push({ id, dx: Math.round((Math.random() - 0.5) * 50) / 100, tilt: Math.round((Math.random() - 0.5) * 10) / 100 });
    game.last = me;
    game.at = Date.now();
    game.earned[me] = (game.earned[me] || 0) + POINTS[size];
    person.points += POINTS[size];
    person.placed++;
    s.record = Math.max(s.record, game.pile.length);
    return board(channel, s, `${interaction.user} added the ${thing}. +${POINTS[size]}`);
  });
}

async function top(interaction) {
  const s = state();
  const list = Object.entries(s.people).filter(([, p]) => p.placed || p.out).sort((a, b) => b[1].points - a[1].points).slice(0, 10);
  if (!list.length) return say(interaction, 'Nobody has played yet. Try /stack play.');
  const clumsy = Object.entries(s.people).sort((a, b) => b[1].out - a[1].out)[0];
  const e = new EmbedBuilder().setColor(config.color).setTitle('Best stackers')
    .setDescription(list.map(([id, p], i) => `**${i + 1}.** <@${id}>: ${p.points} ${p.points === 1 ? 'point' : 'points'}, thrown out ${p.out}×`).join('\n') + (clumsy[1].out ? `\n\nLoudest person here: <@${clumsy[0]}>` : ''))
    .setFooter({ text: `Highest pile ever: ${s.record}` });
  return interaction.reply({ embeds: [e], allowedMentions: { parse: [] } });
}

module.exports = { data, execute, risk, buttons: { stack: press } };
