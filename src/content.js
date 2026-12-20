// All the text the bot posts. Edit freely, then run /post again.
// Plain on purpose: short lines, real examples, no hype.

const rules = [
  ['Be decent to people',
    'Banter between friends is fine. If someone asks you to stop, you stop. No bullying, no pile-ons, no making fun of someone for being new, young or bad at the game.'],
  ['No hate',
    'No slurs, no racist, sexist or homophobic jokes, no nazi stuff. This one is an instant ban, no warning.'],
  ['Keep it kid friendly',
    'A lot of players are under 16. No nsfw, no gore, no porn links, no jokes about self harm. Swearing is fine in small doses, just not at people.'],
  ['No spam',
    'Same message over and over, walls of caps, emoji floods, mass pinging. Don\'t ping mods or everyone unless it is actually urgent.'],
  ['No begging',
    'Don\'t ask for free eggs, coins, Robux, admin or "can you give me a rare". The answer is no and it gets old fast.'],
  ['Never give out your account stuff',
    'Not your password, not your cookie, not your 2FA code. Not to a mod, not to me, not to a "Roblox employee". Nobody from the game will ever ask. If a link says "free Robux" or "verify to get an egg", it is a scam, report it, don\'t click it.'],
  ['Trade in game only',
    'No selling eggs, coins or accounts for real money, Robux or gift cards, and no account trading. If someone wants you to "trade first" outside the game, walk away.'],
  ['Exploits',
    'Found a way to cheat or duplicate stuff? Don\'t post it, don\'t brag about it. DM a mod. Posting or sharing exploits is a ban.'],
  ['No ads',
    'No other servers, no "sub to me", no selling stuff. Posting your own clips or TikToks of our games is fine.'],
  ['Right channel, English',
    'Keep topics in the right channel, and each game in its own channels. Chat in English so the mods can read it.'],
  ['Mods have the last word',
    'Think a ruling was unfair? Message a mod politely in DMs, don\'t argue in the chat.'],
];

const punishments =
  'First time is a warning, then a timed mute, then a ban. Bad stuff (rules 2, 6, 7, 8) skips straight to a ban.\n' +
  'Discord is 13+, so if you\'re younger than that you shouldn\'t be here yet. That\'s Discord\'s rule, not ours.';

const welcome =
  'This is the home of **Moft Studio** on Roblox: **🥚 Egg Bowling: 1 in 1,000,000** and **🦖 Mine a Dino**. Updates, codes, bug reports and chat for both games live here.\n\n' +
  '**1.** Read the rules and press the green button under them.\n' +
  '**2.** Pick the games you play. Each game gets its own channels, so you only see what you care about.\n\n' +
  'Join the Moft Studio group on Roblox too: it gives a free reward in both games.';

// Keep this in step with Catalog.Codes in the game. Add a line here when you add a code there.
const codes = [
  ['XMAS', '300 coins + 75 XP'],
  ['RELEASE', '500 coins + 100 XP'],
  ['BONK', '250 coins + 50 XP'],
];
const codesHow =
  'Open the **Quests** window in the game, type the code in the box at the bottom and hit **REDEEM**.\n' +
  'Each code works once per player. Type it exactly as shown, capitals or not doesn\'t matter.';

// Mine a Dino: keep in step with CODES in the game's Systems/Rewards (the public ones only)
const dinoCodes = [
  ['RELEASE', '1,000 coins'],
  ['THANKYOU', '50 gems'],
  ['MERRYXMAS', '150 gems + 5 TNT (24 Dec to 1 Jan)'],
];
const dinoCodesHow =
  'Press the **Codes** button in the game\'s menu, type the code and press **REDEEM**.\n' +
  'Each code works once per player.';

const bugGuide =
  'Found a bug? Use **/bug** and fill in the three boxes:\n' +
  '- what happened\n' +
  '- where it happened (which map, which egg, which screen)\n' +
  '- what you play on (phone, tablet or PC)\n\n' +
  'A screenshot or a screen recording helps a lot, reply under your report with it. One bug per report please.\n' +
  'Got an idea instead? Use **/suggest**.';

const updateFooter =
  '\n\n✅ means you read the whole update.\n👍 means you like it.\n👎 means you don\'t.\n\nThanks for playing and for all the feedback!';

module.exports = { rules, punishments, welcome, codes, codesHow, dinoCodes, dinoCodesHow, bugGuide, updateFooter };
