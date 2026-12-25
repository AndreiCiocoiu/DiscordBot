// Everything that happens by itself, looked at once a minute.
const store = require('./store');
const { hasKey } = require('./gamedata');
const reports = require('./reports');
const giveaway = require('./commands/giveaway');
const lfg = require('./commands/lfg');
const throws = require('./throws');

const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
function london(t = new Date()) {
  const p = Object.fromEntries(parts.formatToParts(t).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: p.weekday };
}

let minute = 0;
let busy = false;
async function tick(guild) {
  if (busy) return;
  busy = true;
  const now = london();
  const jobs = [['giveaways', () => giveaway.finish(guild)], ['lfg', () => lfg.finish(guild)]];
  if (minute % 10 === 0) {
    jobs.push(['milestone', () => reports.milestone(guild)]);
    if (hasKey()) jobs.push(['panel', () => reports.panel(guild)]);
  }
  if (hasKey() && now.hour >= 9 && store.get('daily') !== now.day) {
    jobs.push(['daily', async () => { if (await reports.daily(guild, now.weekday === 'Mon')) store.set('daily', now.day); }]);
  }
  if (now.weekday === 'Sun' && now.hour >= 18 && store.get('throws') !== now.day) {
    jobs.push(['throws', async () => { await throws.pick(guild); store.set('throws', now.day); }]);
  }
  minute++;
  for (const [name, job] of jobs) {
    try { await job(); } catch (e) { console.warn(`${name}:`, e.message); }
  }
  busy = false;
}

function start(guild) {
  tick(guild);
  setInterval(() => tick(guild), 60 * 1000);
}

module.exports = { start, tick, london };
