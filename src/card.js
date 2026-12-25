// Draws the welcome picture on top of the game's own art:
// avatar, name and member number in the night sky, left of Dad's pile.
const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');

const FONT = 'Lilita One';
try {
  const dir = path.dirname(require.resolve('@fontsource/lilita-one/package.json'));
  GlobalFonts.registerFromPath(path.join(dir, 'files', 'lilita-one-latin-400-normal.woff'), FONT);
  GlobalFonts.registerFromPath(path.join(dir, 'files', 'lilita-one-latin-ext-400-normal.woff'), FONT);
} catch (e) {
  console.warn('welcome card font not found, falling back to sans-serif');
}
try { // the small print on the stats picture (Railway has no fonts of its own)
  const dir = path.dirname(require.resolve('@fontsource/nunito/package.json'));
  for (const set of ['latin', 'latin-ext']) GlobalFonts.registerFromPath(path.join(dir, 'files', `nunito-${set}-700-normal.woff`), 'Nunito');
} catch (e) {
  console.warn('small font not found, falling back to sans-serif');
}
const family = `"${FONT}", "DejaVu Sans", sans-serif`;
const plain = '"Nunito", "DejaVu Sans", sans-serif';

const W = 1000;
const H = 563;

const ART = path.join(__dirname, '..', 'assets', 'welcome-dad.jpg');
let art = null;
const background = () => { art = art || loadImage(ART); return art; };

function fit(ctx, text, maxWidth, start, min) {
  let size = start;
  ctx.font = `${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > min) {
    size -= 2;
    ctx.font = `${size}px ${family}`;
  }
  let t = text;
  if (ctx.measureText(t).width > maxWidth) {
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    t += '…';
  }
  return t;
}

// white text with a dark outline, like the game's own titles
function outlined(ctx, text, x, y, fill, stroke, width) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y + 4);
  ctx.fillStyle = stroke;
  ctx.fillText(text, x, y + 4);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/**
 * @param {{ name: string, avatarUrl?: string|null, number?: number }} o
 * @returns {Promise<Buffer>} PNG
 */
async function welcomeCard({ name, avatarUrl, number }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(await background(), 0, 0, W, H);

  // avatar
  const ax = 108;
  const ay = 118;
  const ar = 66;
  ctx.save();
  ctx.shadowColor = 'rgba(10,30,100,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ax, ay, ar + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.arc(ax, ay, ar + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  try {
    if (!avatarUrl) throw new Error('no avatar');
    const img = await loadImage(avatarUrl);
    ctx.drawImage(img, ax - ar, ay - ar, ar * 2, ar * 2);
  } catch (e) {
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
    ctx.fillStyle = '#4a3f9e';
    ctx.font = `84px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name[0] || '?').toUpperCase(), ax, ay + 6);
  }
  ctx.restore();

  // text
  const tx = 200;
  const tw = 365; // the pile starts right after it
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `28px ${family}`;
  outlined(ctx, 'WELCOME TO MOFT STUDIO', tx, 78, '#ffd65c', '#1b1540', 9);

  const shown = fit(ctx, name, tw, 66, 32);
  outlined(ctx, shown, tx, 146, '#ffffff', '#1b1540', 12);

  if (number) {
    ctx.font = `28px ${family}`;
    outlined(ctx, `member #${number.toLocaleString('en-GB')}`, tx, 184, '#ffffff', '#1b1540', 8);
  }

  return canvas.toBuffer('image/png');
}

module.exports = { welcomeCard, family, plain, fit, outlined };
