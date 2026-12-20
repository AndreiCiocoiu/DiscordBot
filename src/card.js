// Draws the welcome picture on top of the game's own art:
// avatar, name and member number on the open sky above the eggs.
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
const family = `"${FONT}", "DejaVu Sans", sans-serif`;

const W = 1000;
const H = 563;

const BACKGROUNDS = {
  cartoon: path.join(__dirname, '..', 'assets', 'welcome-cartoon.jpg'),
  '3d': path.join(__dirname, '..', 'assets', 'welcome-3d.jpg'),
};
const cache = {};
async function background(style) {
  const file = BACKGROUNDS[style] || BACKGROUNDS.cartoon;
  if (!cache[file]) cache[file] = loadImage(file);
  return cache[file];
}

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

// white text with a dark blue outline, like the game's own titles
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
 * @param {{ name: string, avatarUrl?: string|null, number?: number, style?: 'cartoon'|'3d' }} o
 * @returns {Promise<Buffer>} PNG
 */
async function welcomeCard({ name, avatarUrl, number, style = process.env.WELCOME_STYLE || 'cartoon' }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(await background(style), 0, 0, W, H);

  // a touch of darkening at the top so white text reads on bright sky
  const shade = ctx.createLinearGradient(0, 0, 0, 230);
  shade.addColorStop(0, 'rgba(10,40,120,0.30)');
  shade.addColorStop(1, 'rgba(10,40,120,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, 230);

  // avatar
  const ax = 175;
  const ay = 112;
  const ar = 74;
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
    ctx.fillStyle = '#2a4fb0';
    ctx.font = `84px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name[0] || '?').toUpperCase(), ax, ay + 6);
  }
  ctx.restore();

  // text
  const tx = 285;
  const tw = 685;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `34px ${family}`;
  outlined(ctx, 'WELCOME TO MOFT STUDIO', tx, 70, '#ffe27a', '#1d3f9c', 9);

  const shown = fit(ctx, name, tw, 82, 38);
  outlined(ctx, shown, tx, 152, '#ffffff', '#1d3f9c', 12);

  if (number) {
    ctx.font = `28px ${family}`;
    outlined(ctx, `member #${number.toLocaleString('en-GB')}`, tx, 192, '#ffffff', '#1d3f9c', 8);
  }

  return canvas.toBuffer('image/png');
}

module.exports = { welcomeCard };
