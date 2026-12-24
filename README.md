# Moft Studio bot

Discord bot for the Moft Studio server, home of **Stack on Sleeping Dad**. Welcome picture, rules, updates, bug reports, player count, moderation and logs.

## How the server works

1. New people see #welcome and #rules. They press the green **I read the rules** button (needs `/lock`), get the Member role, and the rest opens.
2. The game has its own category, **😴 SLEEPING DAD**: updates (read only), best-throws, tall-piles, find-players, suggestions, bug-reports. Welcome, rules, announcements, general and the staff rooms sit outside it.

`/studio` builds that. It shows the plan and asks first, makes only what's missing, changes the bot's profile picture and refreshes the fixed messages. The old games (Egg Bowling, Mine a Dino: `retired` in `src/config.js`) go last, and only if everything before worked. You choose with the button: delete them, or keep them in a hidden **📦 ARCHIVE** category.

The game, its Roblox link and its channels are in `src/config.js` (`game`).

**Opening the game:** while Roblox doesn't let players in (private, or no content rating yet) the welcome message says it's still being tested and has no Play button. The bot checks every 5 minutes and changes the message by itself when the game opens.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/studio` | admins | builds the server around the game and removes the old ones (asks first) |
| `/update` | mods | opens a box, you type the update, it posts in #updates and pings @everyone |
| `/post` | mods | posts or refreshes the rules, welcome message, bug guide |
| `/check` | mods | shows which of your existing channels the bot found and can write in |
| `/undo-setup` | admins | removes channels the very first version of `/setup` created by mistake (asks first) |
| `/warn` `/warnings` `/mute` `/unmute` `/kick` `/ban` `/purge` `/slowmode` `/staff` | staff | moderation; every action is logged in the staff channel. Warnings are saved in `data/warnings.json` (set `DATA_DIR` to your Railway volume path to keep them across redeploys) |
| `/staff-rooms` | admins | creates the private `#mod-logs`, `#server-logs` and `#staff-commands` rooms if they're missing (asks first) |
| `/lock` | admins | new people only see welcome + rules until they press the green button; shows the plan and asks first |
| `/unlock` | admins | undoes `/lock` (asks first) |
| `/bug` | everyone | bug report form, lands in #bug-reports |
| `/suggest` | everyone | idea form, lands in #suggestions with 👍 👎 |
| `/players` | everyone | live player count from Roblox |

### Writing an update

Run `/update`. In the box:

```
## Bath time
- first change
- second change

## Fixes
- another change
```

`##` line = section title, `-` line = bullet. Options: `preview` shows it only to you, `ping` turns the @everyone off, `image` adds a picture.

## New bot, step by step

1. discord.com/developers/applications > New Application > name it Sleeping Dad.
2. Bot tab: Reset Token and copy it straight into Railway (never into chat or git). Turn on **Server Members Intent** and **Message Content Intent**.
3. OAuth2 > URL Generator: scopes `bot` and `applications.commands`. Permissions: Manage Roles, Manage Channels, Manage Messages, Moderate Members, View Channels, Send Messages, Embed Links, Attach Files, Add Reactions, Read Message History. Open the link and add it to the server.
4. Discord > Settings > Advanced > Developer Mode on. Right click the server > Copy Server ID. That is `GUILD_ID`. The application ID on the General Information page is `CLIENT_ID`.
5. Railway: new service from this repo. Variables: `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`.
6. In the server: run `/check` to see which of your channels it found, then `/post everything`.

## Notes

- Commands are only registered in the server whose ID is in `GUILD_ID`, and the bot ignores every other server.
- Texts live in `src/content.js`. Run `/post` again after editing, it updates the old message instead of posting a new one.
- The bot uses the channels you already have (welcome, rules, updates, bug-reports, suggestions, general). Names with emoji are fine. Only `/studio` and `/staff-rooms` create channels, and both ask first. Allowed links and channel names are in `src/config.js`.
- The welcome picture is drawn on `assets/welcome-dad.jpg`, a render of the game's own Dad.
- `npm run card` draws a sample welcome picture to `test-card.png`.

## Logs

Two private log rooms, one line per event in the form
`[Member: Bob (@bob99)] / [By: Moft] / [Reason: begging] / [Duration: Permanent]`

- **#mod-logs** (also: moderation-logs, mod-log, modlog, staff-logs): bans, unbans, kicks, mutes, warnings, purges, slowmode, auto mutes and removed links.
- **#server-logs** (also: activity-logs, member-logs, audit-log, logs): joins, leaves, edited and deleted messages, nicknames, role and channel changes, voice, invites, members accepting the rules, and every staff command that was run.

"By" comes from the audit log, so give the bot **View Audit Log**. If there is no #mod-logs the moderation lines go to #server-logs, then to #staff-chat. The server stream only ever goes to #server-logs.
`/staff-rooms` creates whatever is missing (#mod-logs, #server-logs, #staff-commands) after asking.
