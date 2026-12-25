// The picture of /stats and the reports: four numbers, how far new players get, and visits over time.
const { createCanvas } = require('@napi-rs/canvas');
const { family, plain } = require('./card');
const { time } = require('./gamedata');

const W = 1000;
const H = 760;
const INK = '#ffffff';
const SOFT = '#b9b2e6';
const BACK = '#1b1740';
const PANEL = '#272159';
const TRACK = '#39327a';
const BAR = '#a78bfa';
const n = (x) => Math.round(x).toLocaleString('en-GB');

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
}
function text(ctx, t, x, y, size, color = INK, align = 'left', face = family) {
  ctx.font = `${size}px ${face}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(t, x, y);
}

// a bar that stands on the line at the bottom, round at the top
function column(ctx, x, base, w, h) {
  if (h <= 0) return;
  const r = Math.min(4, w / 2, h);
  ctx.beginPath(); ctx.roundRect(x, base - h, w, h, [r, r, 0, 0]); ctx.fill();
}

// f: facts() of the period, before: facts() of the period before it (or null), bars: [{ label, count }]
function statsCard({ title, f, before, beforeName, bars, barsTitle }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = BACK; ctx.fillRect(0, 0, W, H);
  text(ctx, title, 32, 58, 34);

  const change = (a, b) => {
    if (!before) return '';
    if (!b) return a ? `none ${beforeName}` : '';
    const p = Math.round((a / b - 1) * 100);
    return p === 0 ? `same as ${beforeName}` : `${p > 0 ? '+' : ''}${p}% on ${beforeName}`;
  };
  const tiles = [
    ['Visits', n(f.visits), change(f.visits, before?.visits)],
    ['New players', n(f.fresh), change(f.fresh, before?.fresh)],
    ['Average stay', f.ended ? time(f.stay) : '-', change(f.stay, before?.stay)],
    ['Matches played', n(f.matches), change(f.matches, before?.matches)],
  ];
  tiles.forEach(([label, value, note], i) => {
    const x = 32 + i * 238;
    panel(ctx, x, 84, 222, 132);
    text(ctx, label, x + 18, 116, 17, SOFT, 'left', plain);
    text(ctx, value, x + 18, 166, 40);
    if (note) text(ctx, note, x + 18, 198, 13, SOFT, 'left', plain);
  });

  // the funnel: every bar is a part of the first one
  panel(ctx, 32, 236, 936, 256);
  text(ctx, 'How far new players get on their first visit', 52, 272, 21);
  const first = f.steps[0].count;
  f.steps.forEach((s, i) => {
    const y = 292 + i * 38;
    const part = first ? Math.min(1, s.count / first) : 0;
    text(ctx, s.label, 52, y + 19, 16, INK, 'left', plain);
    ctx.fillStyle = TRACK; ctx.beginPath(); ctx.roundRect(230, y, 560, 26, 4); ctx.fill();
    if (part > 0) { ctx.fillStyle = BAR; ctx.beginPath(); ctx.roundRect(230, y, Math.max(4, 560 * part), 26, [0, 4, 4, 0]); ctx.fill(); }
    text(ctx, first ? `${Math.round(part * 100)}%` : '-', 860, y + 20, 19, INK, 'right');
    text(ctx, n(s.count), 948, y + 19, 15, SOFT, 'right', plain);
  });

  // visits over time
  panel(ctx, 32, 512, 936, 216);
  text(ctx, barsTitle, 52, 548, 21);
  const max = Math.max(1, ...bars.map((b) => b.count));
  const base = 696;
  const slot = 896 / bars.length;
  const wide = Math.min(38, slot - 4);
  const best = bars.findIndex((b) => b.count === max);
  bars.forEach((b, i) => {
    const x = 52 + i * slot + (slot - wide) / 2;
    ctx.fillStyle = BAR;
    const h = (b.count / max) * 108;
    column(ctx, x, base, wide, h);
    if (b.count > 0 && (bars.length <= 10 || i === best)) text(ctx, n(b.count), x + wide / 2, base - h - 7, 14, INK, 'center', plain);
    if (b.label) text(ctx, b.label, x + wide / 2, base + 20, 13, SOFT, 'center', plain);
  });
  ctx.fillStyle = TRACK; ctx.fillRect(52, base, 896, 1);
  return canvas.toBuffer('image/png');
}

module.exports = { statsCard };
