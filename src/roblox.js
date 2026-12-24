// Public Roblox facts about the game. No key needed.
const config = require('./config');

// Players can't open a game that has no content rating yet, even when it is set to public.
async function unrated(universeId) {
  const res = await fetch('https://apis.roblox.com/experience-guidelines-api/experience-guidelines/get-age-recommendation', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ universeId: String(universeId) }),
  });
  if (!res.ok) throw new Error('roblox rating ' + res.status);
  const json = await res.json();
  return json.ageRecommendationDetails?.summary?.ageRecommendation?.contentMaturity === 'unrated';
}

async function stats(universeId = config.game.universeId) {
  const res = await fetch(`https://games.roblox.com/v1/games?universeIds=${universeId}`, {
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error('roblox ' + res.status);
  const json = await res.json();
  const g = json.data && json.data[0];
  // A private game comes back as an empty entry (no name, everything 0).
  const hidden = !g || !g.name || /unavailable/i.test(g.name) || g.isContentRestricted === true;
  if (hidden || await unrated(universeId)) return { open: false, playing: 0, visits: 0, favorites: 0 };
  return { open: true, playing: g.playing ?? 0, visits: g.visits ?? 0, favorites: g.favoritedCount ?? 0 };
}

module.exports = { stats };
