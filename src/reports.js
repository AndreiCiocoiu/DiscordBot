// Turns the game's totals into Discord messages: /stats, the live panel, the daily and the weekly report.
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('./config');
const game = require('./gamedata');
const store = require('./store');
const { statsCard } = require('./statscard');
const { stats } = require('./roblox');
const { findChannel, ensureBotAccess } = require('./util');

const PERIODS = {
  today: { name: 'Today', from: 0, count: 1, before: 'yesterday' },
  yesterday: { name: 'Yesterday', from: 1, count: 1, before: 'the day before' },
  week: { name: 'Last 7 days', from: 1, count: 7, before: 'the 7 days before' },
  month: { name: 'Last 30 days', from: 1, count: 30, before: null },
};
const NO_KEY = 'I can\'t read the game\'s numbers yet: `ROBLOX_STATS_KEY` is missing in Railway. The README of the bot says how to make that key.';

const n = (x) => Math.round(x).toLocaleString('en-GB');
const pretty = (day, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const spaced = (id) => id.replace(/([a-z])([A-Z])/g, '$1 $2');
const share = (list, total, names = {}) => list.slice(0, 4).map(([k, c]) => `${names[k] || spaced(k)} ${Math.round((c / total) * 100)}%`).join(', ');

async function build(which) {
  const p = PERIODS[which];
  const names = game.daysBack(p.from, p.count);
  const list = await game.days(names);
  const f = game.facts(game.sum(list));
  // today isn't over, so comparing it with a whole day would only look bad
  const old = p.before && which !== 'today' ? game.facts(game.sum(await game.days(game.daysBack(p.from + p.count, p.count)))) : null;
  const single = p.count === 1;
  const title = `${p.name}, ${single ? pretty(names[0]) : `${pretty(names[0])} to ${pretty(names[names.length - 1])}`}`;
  const bars = single
    ? f.hours.map((count, i) => ({ count, label: i % 3 === 0 ? `${i}:00` : '' }))
    : list.map((d, i) => ({ count: d.n.joins || 0, label: p.count <= 7 ? pretty(d.day, { weekday: 'short' }) : i % 5 === 0 ? pretty(d.day, { day: 'numeric', month: 'short' }) : '' }));

  const lines = [];
  if (!f.visits) lines.push('Nobody came by. Dad slept really well.');
  if (f.visits && f.fresh < 20) lines.push(`Only ${f.fresh} new ${f.fresh === 1 ? 'player' : 'players'}, so don't read too much into the percentages yet.`);
  if (f.steps[0].count >= 20) {
    // the step that loses the most people
    let worst = null;
    f.steps.slice(1).forEach((s, i) => { const lost = f.steps[i].count - s.count; if (!worst || lost > worst.lost) worst = { lost, from: f.steps[i], to: s }; });
    if (worst.lost > 0) lines.push(`Most new players are lost between **${worst.from.label}** and **${worst.to.label}**: ${n(worst.lost)} of ${n(worst.from.count)}.`);
  }
  const e = new EmbedBuilder().setColor(config.color).setImage('attachment://stats.png');
  if (lines.length) e.setDescription(lines.join('\n'));
  if (f.ended) {
    e.addFields({ name: 'How long they stay', value: f.stays.map((s) => `${s.label}: **${Math.round((s.count / f.ended) * 100)}%**`).join('\n'), inline: true });
    e.addFields({ name: 'Playing', value: [
      `Matches per visit: **${f.each.toFixed(1)}**`,
      f.rounds ? `One match takes **${f.length.toFixed(1)} min**` : null,
      f.rounds ? `Pressed "again": **${n(f.again)}**` : null,
      f.back ? `Came back from an earlier day: **${n(f.back)}**` : null,
      f.gone ? `Left while loading: **${n(f.gone)}**` : null,
    ].filter(Boolean).join('\n'), inline: true });
  }
  const rooms = f.top('room');
  const cards = f.top('card');
  if (rooms.length) e.addFields({ name: 'Rooms', value: share(rooms, rooms.reduce((a, r) => a + r[1], 0), config.game.numbers.rooms) });
  if (cards.length && !single) e.addFields({ name: 'Cards', value: share(cards, cards.reduce((a, r) => a + r[1], 0)) });
  const sold = f.top('sold');
  if (sold.length) e.addFields({ name: 'Bought with Robux', value: sold.map(([k, c]) => `${config.game.numbers.shop[k] || spaced(k)} ×${n(c)}`).join(', ') });
  e.setFooter({ text: `Totals only, days in UTC.${f.own ? ` You two joined ${n(f.own)} times, that isn't counted.` : ''}` });
  const png = statsCard({ title, f, before: old, beforeName: p.before, bars, barsTitle: single ? 'When they came (UTC)' : 'Visits per day' });
  return { embeds: [e], files: [new AttachmentBuilder(png, { name: 'stats.png' })], facts: f };
}

async function room(guild) {
  const ch = findChannel(guild, 'gamestats');
  return ch && (await ensureBotAccess(ch)) ? ch : null;
}
const strip = ({ facts, ...payload }) => payload;

// one message that always shows today
async function panel(guild) {
  const ch = await room(guild);
  if (!ch) return;
  const payload = strip(await build('today'));
  payload.content = `**Today so far** · updated <t:${Math.floor(Date.now() / 1000)}:R>`;
  const id = store.get('panel');
  const old = id && await ch.messages.fetch(id).catch(() => null);
  if (old) { await old.edit({ ...payload, attachments: [] }); return; }
  const msg = await ch.send(payload);
  await msg.pin().catch(() => {});
  store.set('panel', msg.id);
}

async function daily(guild, monday) {
  const ch = await room(guild);
  if (!ch) return false;
  const day = await build('yesterday');
  const week = monday ? await build('week') : null;
  if (day.facts.visits) await ch.send({ ...strip(day), content: '**Yesterday**' });
  if (week && week.facts.visits) await ch.send({ ...strip(week), content: '**Last week**' });
  return true;
}

// visits that are worth telling everybody about. Roblox shows this number on the game's page.
const LEVELS = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000];
async function milestone(guild) {
  const s = await stats();
  if (!s.open) return;
  const reached = LEVELS.filter((l) => s.visits >= l).pop() || 0;
  const told = store.get('milestone');
  if (told === undefined || reached <= told) { if (told === undefined) store.set('milestone', reached); return; } // the first time: just remember
  store.set('milestone', reached);
  const ch = findChannel(guild, 'general');
  if (ch) await ch.send(`**${n(reached)} visits** to ${config.game.full}. That's a lot of noise in one house. Thanks for playing!`);
}

module.exports = { build, strip, panel, daily, milestone, PERIODS, NO_KEY };
