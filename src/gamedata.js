// The totals the game keeps (2 - Source Code/src/server/Systems/Numbers.luau): visits, how long people stay, matches, and how far
// new players get. ONLY totals: Roblox does not allow names, ids or what one person did on Discord, so never add those.
// Read with Roblox's Open Cloud: ROBLOX_STATS_KEY in Railway, a key that can only read this game's data stores.
const config = require('./config');

const DAY = 86400000;
const done = new Map(); // days that can't change any more

const dayName = (t) => new Date(t).toISOString().slice(0, 10);
const daysBack = (from, count) => Array.from({ length: count }, (_, i) => dayName(Date.now() - (from + count - 1 - i) * DAY)); // oldest first
const hasKey = () => !!process.env.ROBLOX_STATS_KEY;

async function part(day, n) {
  const { universeId, numbers } = config.game;
  const res = await fetch(`https://apis.roblox.com/cloud/v2/universes/${universeId}/data-stores/${numbers.store}/entries/${day}_${n}`, {
    headers: { 'x-api-key': process.env.ROBLOX_STATS_KEY.trim() },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 404) return {}; // nobody came that day, or this part wasn't used
  if (res.status === 401 || res.status === 403) throw new Error('Roblox says the key may not read this game. Check ROBLOX_STATS_KEY.');
  if (!res.ok) throw new Error('Roblox answered ' + res.status);
  return (await res.json()).value || {};
}

function add(into, more) {
  for (const [k, v] of Object.entries(more)) if (Number.isFinite(v)) into[k] = (into[k] || 0) + v;
  return into;
}

async function day(name) {
  if (done.has(name)) return done.get(name);
  const parts = await Promise.all(Array.from({ length: config.game.numbers.parts }, (_, i) => part(name, i + 1)));
  const total = parts.reduce(add, {});
  // the last servers write their part a few minutes after midnight
  if (Date.now() - Date.parse(name) > DAY + 2 * 3600000) done.set(name, total);
  return total;
}

// [{ day: '2026-12-25', joins: 12, ... }], a few at a time so Roblox doesn't mind
async function days(names) {
  const out = [];
  for (let i = 0; i < names.length; i += 5) {
    out.push(...await Promise.all(names.slice(i, i + 5).map(async (n) => ({ day: n, n: await day(n) }))));
  }
  return out;
}

const sum = (list) => list.reduce((all, d) => add(all, d.n), {});

function facts(n) {
  const v = (k) => n[k] || 0;
  const per = (a, b) => (b > 0 ? a / b : 0);
  return {
    visits: v('joins'), fresh: v('new'), back: v('back'), own: v('own'), gone: v('gone'), ended: v('ended'),
    stay: per(v('seconds'), v('ended')), matches: v('matches'), each: per(v('matches'), v('joins')),
    length: per(v('minutes'), v('rounds')), rounds: v('rounds'), again: v('again'),
    steps: config.game.numbers.steps.map((label, i) => ({ label, count: v('step' + (i + 1)) })),
    stays: [['under 1 min', 'stay0'], ['1 to 5 min', 'stay1'], ['5 to 15 min', 'stay5'], ['15 to 30 min', 'stay15'], ['30 min or more', 'stay30']].map(([label, k]) => ({ label, count: v(k) })),
    hours: Array.from({ length: 24 }, (_, i) => v('hour' + String(i).padStart(2, '0'))),
    top: (kind) => Object.entries(n).filter(([k]) => new RegExp(`^${kind}[A-Z]`).test(k)).map(([k, c]) => [k.slice(kind.length), c]).sort((a, b) => b[1] - a[1]),
  };
}

const time = (s) => (s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`.replace(' 60s', ' 59s') : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);

module.exports = { days, daysBack, sum, facts, time, hasKey, dayName };
