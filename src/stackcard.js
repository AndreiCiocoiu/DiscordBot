// Draws Dad with everything that is on him, out of renders of the game's own things.
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { family, plain, fit, outlined } = require('./card');

const DIR = path.join(__dirname, '..', 'assets', 'game');
const ITEMS = JSON.parse(fs.readFileSync(path.join(DIR, 'items.json'), 'utf8'));
const W = 900;
const H = 900;
const PX = 64; // pixels in one stud in the picture of Dad
const BELLY = { x: 20.15, y: 7 - 4.8 }; // where things stand, in studs from the top left of that picture
const cache = new Map();
const picture = (name) => { if (!cache.has(name)) cache.set(name, loadImage(path.join(DIR, name + '.webp'))); return cache.get(name); };

function sky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a1d52'); g.addColorStop(0.6, '#4a3f9e'); g.addColorStop(1, '#7a68ce');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 60; i++) {
    const x = r() * W, y = r() * H * 0.7, s = 1.5 + r() * 3.5;
    ctx.fillStyle = r() < 0.25 ? '#ffe9a8' : '#ffffff';
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y - s * 0.3); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.3, y + s * 0.3);
    ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.3, y + s * 0.3); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.3, y - s * 0.3); ctx.fill();
  }
}

// pile: [{ id, dx, tilt }]
async function pileCard(pile, line) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  sky(ctx);
  const tall = pile.reduce((a, p) => a + ITEMS[p.id].h, 0);
  // the taller the pile, the further away we stand
  const s = Math.max(0.36, Math.min(0.9, (H - 130) / ((tall + 7.4) * PX)));
  const u = PX * s;
  const floor = H - 6.4 * u; // his belly
  const mid = W * 0.52;
  const dad = await picture('_dad');
  ctx.drawImage(dad, mid - BELLY.x * u, floor - BELLY.y * u, dad.width * s, dad.height * s);
  let y = floor;
  for (const p of pile) {
    const i = ITEMS[p.id];
    const img = await picture(p.id);
    ctx.save();
    ctx.translate(mid + p.dx * u, y);
    ctx.rotate(p.tilt);
    ctx.drawImage(img, (-i.W / 2) * u, -(i.H - 0.35) * u, i.W * u, i.H * u);
    ctx.restore();
    y -= i.h * u * 0.98;
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `40px ${family}`;
  outlined(ctx, pile.length ? `${pile.length} ${pile.length === 1 ? 'thing' : 'things'} on Dad` : 'Dad is asleep', 34, 66, '#ffffff', '#1b1540', 10);
  ctx.font = `22px ${plain}`;
  outlined(ctx, line, 34, 102, '#ffd65c', '#1b1540', 6);
  return canvas.toBuffer('image/jpeg', 88);
}

// he woke up, and there they go
async function awakeCard({ name, avatarUrl, count }) {
  const canvas = createCanvas(W, 700);
  const ctx = canvas.getContext('2d');
  sky(ctx);
  const img = await picture('_awake');
  const k = 0.68;
  const edge = img.width * k - 10;
  ctx.drawImage(img, -10, 700 - img.height * k, img.width * k, img.height * k);
  ctx.save(); // the cloud goes on to the right: its own mirror picture
  ctx.beginPath(); ctx.rect(edge - 1, 0, W, 700); ctx.clip();
  ctx.translate(edge * 2, 0); ctx.scale(-1, 1);
  ctx.drawImage(img, edge - img.width * k + 2, 700 - img.height * k, img.width * k, img.height * k);
  ctx.restore();
  const ax = 705, ay = 285, ar = 88;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineCap = 'round';
  for (const [d, l, w] of [[-50, 150, 9], [0, 190, 12], [50, 130, 8]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax - 95 + d * 0.45, ay + 95 + d * 0.45); ctx.lineTo(ax - 95 + d * 0.45 - l * 0.6, ay + 95 + d * 0.45 + l * 0.6); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ax, ay, ar + 8, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(0.5);
  ctx.beginPath(); ctx.arc(0, 0, ar, 0, Math.PI * 2); ctx.clip();
  try { ctx.drawImage(await loadImage(avatarUrl), -ar, -ar, ar * 2, ar * 2); } catch (e) {
    ctx.fillStyle = '#ffc93c'; ctx.fillRect(-ar, -ar, ar * 2, ar * 2);
    ctx.font = `96px ${family}`; ctx.fillStyle = '#4a3f9e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((name[0] || '?').toUpperCase(), 0, 6);
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `54px ${family}`;
  outlined(ctx, 'HE\'S AWAKE!', 690, 84, '#ffd65c', '#1b1540', 12);
  const shown = fit(ctx, name, 370, 46, 24);
  outlined(ctx, shown, 690, 545, '#ffffff', '#1b1540', 10);
  ctx.font = `24px ${plain}`;
  outlined(ctx, `got thrown out at ${count} ${count === 1 ? 'thing' : 'things'}`, 690, 584, '#ffffff', '#1b1540', 6);
  return canvas.toBuffer('image/jpeg', 88);
}

module.exports = { pileCard, awakeCard, ITEMS };
