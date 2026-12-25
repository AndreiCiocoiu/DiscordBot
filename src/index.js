const fs = require('fs');
const path = require('path');
const {
  Client, GatewayIntentBits, Events, REST, Routes, ActivityType, AttachmentBuilder, Partials,
} = require('discord.js');
const config = require('./config');
const { findChannel, ensureBotAccess, EPHEMERAL } = require('./util');
const { welcomeCard } = require('./card');
const { stats } = require('./roblox');
const guard = require('./guard');
const logger = require('./logger');
const store = require('./store');
const clock = require('./clock');
const throws = require('./throws');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Set DISCORD_TOKEN, CLIENT_ID and GUILD_ID (Railway > Variables).');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // needed for the welcome picture
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // needed for the link / spam filter
    GatewayIntentBits.GuildModeration, // ban / unban logs
    GatewayIntentBits.GuildVoiceStates, // voice logs
    GatewayIntentBits.GuildInvites, // invite logs
  ],
  partials: [Partials.Message, Partials.GuildMember], // so edits and deletes of older messages still get logged
});
logger.attach(client, GUILD_ID);

// load every file in commands/
const commands = new Map();
const modals = new Map();
const buttons = new Map();
for (const file of fs.readdirSync(path.join(__dirname, 'commands'))) {
  if (!file.endsWith('.js')) continue;
  const cmd = require(path.join(__dirname, 'commands', file));
  commands.set(cmd.data.name, cmd);
  for (const [id, fn] of Object.entries(cmd.modals || {})) modals.set(id, fn);
  for (const [id, fn] of Object.entries(cmd.buttons || {})) buttons.set(id, fn);
}

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  // only this server. The bot may be in other servers and they shouldn't get these commands.
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
    body: [...commands.values()].map((c) => c.data.toJSON()),
  });
  // If this application used to be another bot, its old commands can still be registered
  // for every server. Set CLEAR_GLOBAL_COMMANDS=true in Railway once to wipe them.
  if (process.env.CLEAR_GLOBAL_COMMANDS === 'true') {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: [] });
    console.log('old global commands cleared (you can remove CLEAR_GLOBAL_COMMANDS now)');
  }
}

// The status under the bot's name. Rotates every minute; numbers refresh every 5 minutes.
// While players can't open the game on Roblox it says "opening soon". The moment that changes, the
// welcome message gets its Play button (or loses it).
let latest = null;
let tick = 0;
function statusLines() {
  const { full } = config.game;
  if (!latest || !latest.open) return [`${full} · opening soon`, 'Shhh. Dad is asleep.'];
  return [latest.playing > 0 ? `${full} · ${latest.playing.toLocaleString('en-GB')} playing now` : full, 'Shhh. Dad is asleep.'];
}
async function updateStatus() {
  if (tick % 5 === 0) {
    try {
      const now = await stats();
      const changed = !latest || latest.open !== now.open;
      latest = now;
      const guild = client.guilds.cache.get(GUILD_ID);
      if (changed && guild) await commands.get('post').publish(guild, 'welcome', { refreshOnly: true });
    } catch (e) { console.warn('status update failed:', e.message); }
  }
  const lines = statusLines();
  client.user.setPresence({ activities: [{ name: lines[tick % lines.length], type: ActivityType.Playing }] });
  tick++;
}

let ready = false;
client.once(Events.ClientReady, async () => {
  console.log(`logged in as ${client.user.tag}`);
  try {
    await registerCommands();
    console.log('commands registered');
  } catch (e) {
    console.error('could not register commands:', e.message);
    if (/Missing Access/i.test(e.message)) {
      console.error('-> the bot is not in the server with that GUILD_ID, or was added without the applications.commands scope. Check GUILD_ID and invite it again.');
    }
  }
  updateStatus();
  setInterval(updateStatus, 60 * 1000);
  // fill the member cache so role and nickname changes can show before/after
  const guild = client.guilds.cache.get(GUILD_ID);
  if (guild) {
    // what it remembers comes first: the buttons and the reports need it
    await guild.channels.fetch().catch(() => {});
    await store.load(guild).catch((e) => console.warn('memory:', e.message));
    ready = true;
    clock.start(guild);
  }
  if (guild) guild.members.fetch().catch((e) => console.warn('member fetch failed:', e.message));
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.guildId !== GUILD_ID) return;
  if (!ready) return interaction.reply({ content: 'I just woke up. Try again in a few seconds.', flags: EPHEMERAL }).catch(() => {});
  try {
    if (interaction.isChatInputCommand()) {
      const cmd = commands.get(interaction.commandName);
      if (cmd) {
        await cmd.execute(interaction);
        // everything staff run goes in the logs
        if (cmd.data.default_member_permissions != null) logger.logCommand(interaction).catch(() => {});
      }
    } else if (interaction.isModalSubmit()) {
      const fn = modals.get(interaction.customId);
      if (fn) await fn(interaction);
    } else if (interaction.isButton()) {
      // 'status:bug:fixed:123' goes to 'status'
      const fn = buttons.get(interaction.customId) || buttons.get(interaction.customId.split(':')[0]);
      if (fn) await fn(interaction);
    }
  } catch (e) {
    console.error('interaction error:', e);
    const msg = { content: 'Something broke on my side, try again.', flags: EPHEMERAL };
    if (interaction.deferred || interaction.replied) interaction.followUp(msg).catch(() => {});
    else interaction.reply(msg).catch(() => {});
  }
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (member.guild.id !== GUILD_ID || member.user.bot) return;
  const channel = findChannel(member.guild, 'welcome');
  if (!channel) return;
  try {
    if (!(await ensureBotAccess(channel))) return console.warn('welcome: no access to the welcome channel');
    const png = await welcomeCard({
      name: member.displayName,
      avatarUrl: member.displayAvatarURL({ extension: 'png', size: 256 }),
      number: member.guild.memberCount,
    });
    const rules = findChannel(member.guild, 'rules');
    await channel.send({
      content: `hey ${member}, welcome to Moft Studio!${rules ? ` Read ${rules} and press the green button to get in.` : ''}`,
      files: [new AttachmentBuilder(png, { name: 'welcome.png' })],
      allowedMentions: { users: [member.id] },
    });
  } catch (e) {
    console.error('welcome failed:', e);
  }
});

client.on(Events.MessageCreate, (message) => {
  if (message.guildId !== GUILD_ID) return;
  guard.check(message).catch((e) => console.warn('guard:', e.message));
  throws.seen(message).catch((e) => console.warn('throws:', e.message));
});

// Railway: a new version is coming
process.on('SIGTERM', () => { store.close().catch(() => {}).finally(() => process.exit(0)); });
process.on('unhandledRejection', (e) => console.error('unhandled:', e));
client.login(DISCORD_TOKEN);
