// Everything you might want to tweak lives here.
module.exports = {
  studioName: 'Moft Studio',

  // The game this server is about. /studio builds its category and channels from this list.
  game: {
    id: 'dad', name: 'Sleeping Dad', full: 'Stack Stuff on Sleeping Dad', emoji: '😴',
    color: 0x8c5cf6,
    universeId: process.env.DAD_UNIVERSE_ID || '10793694140',
    gameUrl: 'https://www.roblox.com/games/95254646987239',
    category: '😴 SLEEPING DAD',
    // key: how the bot finds it (see channels below), readOnly: only staff and the bot write there
    rooms: [
      { key: 'updates', name: '🆕┃updates', readOnly: true, topic: 'What is new in Stack Stuff on Sleeping Dad.' },
      { key: 'throws', name: '🪟┃best-throws', topic: 'He woke up. Post your clips of Dad throwing people out.' },
      { key: 'piles', name: '🏆┃tall-piles', topic: 'Screenshots of your tallest piles. How high did you get before he woke up?' },
      { key: 'players', name: '🤝┃find-players', topic: 'Looking for people to stack with? Say when you are on.' },
      { key: 'suggestions', name: '💡┃suggestions', topic: 'New things to stack, new rooms, new ways to get thrown out. Use /suggest.' },
      { key: 'bugs', name: '🐛┃bug-reports', topic: 'Something broke? Use /bug.' },
      { key: 'stack', name: '😴┃stack-on-dad', topic: 'Put things on Dad together. Don\'t be the one who wakes him.' },
    ],
    // what the game counts (Numbers.luau in the game has the same names)
    numbers: {
      store: 'SnoreStreet_numbers',
      parts: 3,
      steps: ['Came in', 'Placed a thing', 'Finished a match', 'Second match', 'Third match'],
      rooms: { Living: 'Living room', Bath: 'Bath time', Camp: 'Camping', Car: 'Road trip' },
      shop: { Heart: 'Extra heart', Friend: 'Save a friend', Fly: 'Everybody out', VIP: 'VIP', Ticket: 'Golden ticket', GiftVIP: 'VIP for a friend', GiftTicket: 'Golden ticket for a friend' },
    },
  },

  // Rooms only staff see (adminsOnly: not even mods). /studio makes them in the category #staff-chat is in.
  staffRooms: [
    { key: 'gamestats', name: '📊┃game-logs', topic: 'How the game is doing. Totals only: Roblox does not allow names or what one player did here.', adminsOnly: true },
    { key: 'memory', name: '💾┃bot-memory', topic: 'Where the bot keeps what it has to remember. Please leave it alone.', adminsOnly: true },
  ],

  // Roles people pick themselves, so that not everything has to ping everybody. /studio makes them.
  pings: [
    { id: 'updates', role: 'Updates', says: 'when there is something new in the game' },
    { id: 'players', role: 'Find Players', says: 'when somebody wants to play' },
    { id: 'giveaways', role: 'Giveaways', says: 'when there is something to win' },
  ],

  // The games this server used to be about. /studio takes their categories, the game picker and their
  // roles away. Until it has run, the bot ignores every channel in here.
  retired: {
    categories: ['EGG BOWLING', 'MINE A DINO'],
    channels: ['pick-your-game'],
    roles: ['Egg Bowling', 'Mine a Dino'],
  },
  archive: '📦 ARCHIVE', // where the old channels go if you choose to keep them

  groupUrl: 'https://www.roblox.com/communities/67659724',
  color: 0x8c5cf6, // the purple of Dad's nightcap, used on every embed

  // Channels are found by name (any channel whose name contains the word),
  // so fancy names like "📜┃rules" still work.
  // A list means "any of these names". Matches exactly first, then by containing the word.
  channels: {
    welcome: 'welcome',
    rules: 'rules',
    general: 'general',
    updates: 'updates',
    throws: 'best-throws',
    piles: 'tall-piles',
    players: 'find-players',
    stack: 'stack-on-dad',
    gamestats: 'game-logs',
    memory: 'bot-memory',
    suggestions: 'suggestions',
    bugs: ['bug-reports', 'bugs', 'bug'],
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
