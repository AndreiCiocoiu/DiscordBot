// Public Roblox stats for the game. No key needed.
const config = require('./config');

async function stats(universeId = config.universeId) {
  const res = await fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error('roblox ' + res.status);
  const json = await res.json();
  const g = json.data && json.data[0];
  // A private or not-yet-public game comes back as an empty entry (no name, everything 0).
  const hidden = !g || !g.name || /unavailable/i.test(g.name) || g.isContentRestricted === true;
  if (hidden) return { hidden: true, playing: 0, visits: 0, favorites: 0 };
  return { hidden: false, playing: g.playing ?? 0, visits: g.visits ?? 0, favorites: g.favoritedCount ?? 0 };
}

module.exports = { stats };
