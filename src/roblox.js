// Public Roblox stats for the game. No key needed.
const config = require('./config');

async function stats() {
  const res = await fetch(`https://games.roblox.com/v1/games?universeIds=${config.universeId}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error('roblox ' + res.status);
  const json = await res.json();
  const g = json.data && json.data[0];
  if (!g) throw new Error('game not found');
  return { playing: g.playing ?? 0, visits: g.visits ?? 0, favorites: g.favoritedCount ?? 0 };
}

module.exports = { stats };
