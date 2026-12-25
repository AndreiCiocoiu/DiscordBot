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
    'Don\'t ask for free coins, Robux, VIP or admin. The answer is no and it gets old fast.'],
  ['Never give out your account stuff',
    'Not your password, not your cookie, not your 2FA code. Not to a mod, not to me, not to a "Roblox employee". Nobody from the game will ever ask. If a link says "free Robux" or "verify to get VIP", it is a scam, report it, don\'t click it.'],
  ['No buying or selling',
    'No selling accounts, coins or anything else from the game for money, Robux or gift cards.'],
  ['Exploits',
    'Found a way to cheat? Don\'t post it, don\'t brag about it. DM a mod. Posting or sharing exploits is a ban.'],
  ['No ads',
    'No other servers, no "sub to me", no selling stuff. Posting your own clips or TikToks of our game is fine.'],
  ['Right channel, English',
    'Keep topics in the right channel. Chat in English so the mods can read it.'],
  ['Mods have the last word',
    'Think a ruling was unfair? Message a mod politely in DMs, don\'t argue in the chat.'],
];

const punishments =
  'First time is a warning, then a timed mute, then a ban. Bad stuff (rules 2, 6, 7, 8) skips straight to a ban.\n' +
  'Discord is 13+, so if you\'re younger than that you shouldn\'t be here yet. That\'s Discord\'s rule, not ours.';

const welcome =
  'This is the home of **Moft Studio** on Roblox and our game **Stack Stuff on Sleeping Dad**.\n\n' +
  'Dad is asleep. Take turns piling things on his belly: a pizza box, the toaster, the fridge, the cat. ' +
  'Let go while he snores. Whoever wakes him up gets thrown out.\n\n' +
  '**1.** Read the rules and press the green button under them. That opens the rest of the server.\n' +
  '**2.** Say hi in general.\n\n' +
  'Join the Moft Studio group on Roblox too: 10% more coins from every match, and the Moft Studio hat and cape.';

// added to the welcome message for as long as players can't open the game on Roblox
const notOpenYet = '\n\n**The game is still being tested, so it isn\'t open yet.** You\'ll hear it here first.';

const bugGuide =
  'Found a bug? Use **/bug** and fill in the three boxes:\n' +
  '- what happened\n' +
  '- where it happened (living room, bath, camping, car or out on the street)\n' +
  '- what you play on (phone, tablet or PC)\n\n' +
  'A screenshot or a screen recording helps a lot, reply under your report with it. One bug per report please.\n' +
  'Got an idea instead? Use **/suggest**.';

const updateFooter =
  '\n\n✅ means you read the whole update.\n👍 means you like it.\n👎 means you don\'t.\n\nThanks for playing and for all the feedback!';

module.exports = { rules, punishments, welcome, notOpenYet, bugGuide, updateFooter };
