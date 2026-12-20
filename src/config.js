// Everything you might want to tweak lives here.
module.exports = {
  // The server is Moft Studio's: one place for all our games. New people accept the rules, then pick
  // which games they play; each game's channels only show for its role (see src/games.js and /studio).
  studioName: 'Moft Studio',
  games: {
    egg: {
      id: 'egg', name: 'Egg Bowling', full: 'Egg Bowling: 1 in 1,000,000', emoji: '🥚', role: 'Egg Bowling',
      color: 0xffc93c, universeId: process.env.UNIVERSE_ID || '10784825148',
      gameUrl: 'https://www.roblox.com/games/119796900303739', category: '🥚 EGG BOWLING',
      channels: { updates: 'updates', codes: 'codes', bugs: 'bugs', suggestions: 'suggestions' },
      // other Egg Bowling-only channels that move into its category if you have them
      extra: ['trading', 'rare-pulls', 'party-codes', 'screenshots'],
    },
    dino: {
      id: 'dino', name: 'Mine a Dino', full: 'Mine a Dino', emoji: '🦖', role: 'Mine a Dino',
      color: 0x5ad25a, universeId: process.env.DINO_UNIVERSE_ID || '10790802720',
      gameUrl: 'https://www.roblox.com/games/112939956586792', category: '🦖 MINE A DINO',
      channels: { updates: 'dinoupdates', codes: 'dinocodes', bugs: 'dinobugs', suggestions: 'dinosuggestions', chat: 'dinochat' },
      extra: [],
    },
  },

  universeId: process.env.UNIVERSE_ID || '10784825148',
  gameUrl: 'https://www.roblox.com/games/119796900303739',
  groupUrl: 'https://www.roblox.com/communities/67659724',
  gameName: 'Egg Bowling: 1 in 1,000,000',

  color: 0xffc93c, // egg yolk yellow, used on every embed

  // Channels are found by name (any channel whose name contains the word),
  // so fancy names like "📜-rules" still work.
  // A list means "any of these names". Matches exactly first, then by containing the word.
  channels: {
    welcome: 'welcome',
    rules: 'rules',
    updates: 'updates',
    codes: ['codes', 'code'],
    bugs: ['bug-reports', 'bugs', 'bug'],
    suggestions: 'suggestions',
    general: 'general',
    pick: ['pick-your-game', 'pick-a-game', 'choose-your-game', 'pick-your-games'],
    dinoupdates: ['dino-updates'],
    dinocodes: ['dino-codes'],
    dinobugs: ['dino-bugs', 'dino-bug-reports'],
    dinosuggestions: ['dino-suggestions'],
    dinochat: ['dino-chat'],
    // these are matched by exact name only (no "contains"), so a changelog channel can't be mistaken for the logs
    modlogs: ['mod-logs', 'moderation-logs', 'mod-log', 'modlog', 'staff-logs'],
    serverlogs: ['server-logs', 'activity-logs', 'member-logs', 'audit-log', 'logs'],
    staffcommands: ['staff-commands', 'staff-bot', 'mod-commands', 'bot-commands', 'staff-bot-commands'],
    staffchat: ['staff-chat'],
  },

  memberRole: 'Member',

  // Links people can post without getting deleted.
  allowedLinkHosts: [
    'roblox.com', 'ro.blox.com',
    'tiktok.com', 'youtube.com', 'youtu.be',
    'tenor.com', 'giphy.com',
    'discord.com', 'discordapp.com', 'discordapp.net',
    // add your own invite here, or set EXTRA_LINK_HOSTS=discord.gg/yourcode in Railway
    ...(process.env.EXTRA_LINK_HOSTS || '').split(',').map((x) => x.trim()).filter(Boolean),
  ],
};
