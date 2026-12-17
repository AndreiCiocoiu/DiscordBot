// Everything you might want to tweak lives here.
module.exports = {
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
