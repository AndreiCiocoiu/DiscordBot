# Moft Studio bot

Discord bot for the Moft Studio server, home of **Egg Bowling** and **Mine a Dino**. Welcome picture, rules, a game picker, updates, bug reports, player counts, moderation and logs.

## How the server works

1. New people see #welcome and #rules. They press the green **I read the rules** button (needs `/lock`).
2. Straight away the bot asks **which games do you play?** with buttons: 🥚 Egg Bowling, 🦖 Mine a Dino, or Both. The same buttons sit pinned in **#🎮-pick-your-game**, so anyone can change it later (press a game again to hide it).
3. Each game has a role (**Egg Bowling**, **Mine a Dino**) and its own category (**🥚 EGG BOWLING**, **🦖 MINE A DINO**). A game's channels only show for people with its role. Welcome, rules, general and the staff rooms are shared.

`/studio` sets all of this up once (shows the plan and asks first, and running it again only does what's missing):
renames the server to Moft Studio (needs **Manage Server** on the bot's role, otherwise do it by hand), makes the two roles, moves the Egg Bowling channels (updates, codes, bugs, suggestions, trading, rare-pulls, party-codes, screenshots) into the Egg Bowling category, makes #dino-updates, #dino-codes, #dino-chat, #dino-bugs and #dino-suggestions (copying their Egg Bowling twin's settings), makes #pick-your-game, gives everyone already in the server the Egg Bowling role so nobody loses channels, and re-posts the welcome message.

The games, their Roblox links and channel names are in `src/config.js` (`games`). Mine a Dino's channels are the ones with "dino" in the name.

## Commands

| Command | Who | What it does |
|---|---|---|
| `/studio` | admins | turns the server into Moft Studio: game roles, game categories, the game picker (asks first) |
| `/update game:` | mods | opens a box, you type the update, it posts in that game's updates channel and pings that game's role |
| `/post` | mods | posts or refreshes the rules, welcome message, game picker, Egg Bowling / Mine a Dino codes, bug guide |
| `/check` | mods | shows which of your existing channels the bot found and can write in |
| `/undo-setup` | admins | removes channels the very first version of `/setup` created by mistake (asks first) |
| `/warn` `/warnings` `/mute` `/unmute` `/kick` `/ban` `/purge` `/slowmode` `/staff` | staff | moderation; every action is logged in the staff channel. Warnings are saved in `data/warnings.json` (set `DATA_DIR` to your Railway volume path to keep them across redeploys) |
| `/staff-rooms` | admins | creates the private `#mod-logs`, `#server-logs` and `#staff-commands` rooms if they're missing (asks first) |
| `/lock` | admins | new people only see welcome + rules until they press the green button; shows the plan and asks first |
| `/unlock` | admins | undoes `/lock` (asks first) |
| `/bug game:` | everyone | bug report form, lands in that game's bugs channel |
| `/suggest game:` | everyone | idea form, lands in that game's suggestions channel with 👍 👎 |
| `/players` | everyone | live player counts for both games from Roblox |

### Writing an update

Run `/update`. In the box:

```
## 🎳 Bowling
- first change
- second change

## 🥚 Eggs
- another change
```

`##` line = section title, `-` line = bullet. Options: `preview` shows it only to you, `ping` turns the @everyone off, `image` adds a picture.

## New bot, step by step

1. discord.com/developers/applications > New Application > name it Egg.
2. Bot tab: Reset Token and copy it straight into Railway (never into chat or git). Turn on **Server Members Intent** and **Message Content Intent**.
3. OAuth2 > URL Generator: scopes `bot` and `applications.commands`. Permissions: Manage Roles, Manage Channels, Manage Messages, Moderate Members, View Channels, Send Messages, Embed Links, Attach Files, Add Reactions, Read Message History. Open the link and add it to the server.
4. Discord > Settings > Advanced > Developer Mode on. Right click the server > Copy Server ID. That is `GUILD_ID`. The application ID on the General Information page is `CLIENT_ID`.
5. Railway: new service from this repo. Variables: `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`.
6. In the server: run `/check` to see which of your channels it found, then `/post everything`.

## Notes

- Commands are only registered in the server whose ID is in `GUILD_ID`, and the bot ignores every other server.
- Texts live in `src/content.js`. Run `/post` again after editing, it updates the old message instead of posting a new one.
- The bot uses the channels you already have (welcome, rules, updates, bug-reports, suggestions, general). Names with emoji are fine. Only `/studio` and `/staff-rooms` create channels, and both ask first. Allowed links and channel names are in `src/config.js`.
- Codes for each game are listed in `src/content.js` (`codes` for Egg Bowling, `dinoCodes` for Mine a Dino). Keep them in step with the games and run `/post` again.
- The welcome picture is drawn on the game art in `assets/`. Set `WELCOME_STYLE=3d` in Railway to use the 3D render version instead of the cartoon one.
- `npm run card` draws a sample welcome picture to `test-card.png`.

## Logs

Two private log rooms, one line per event in the form
`[Member: Bob (@bob99)] / [By: Moft] / [Reason: begging] / [Duration: Permanent]`

- **#mod-logs** (also: moderation-logs, mod-log, modlog, staff-logs): bans, unbans, kicks, mutes, warnings, purges, slowmode, auto mutes and removed links.
- **#server-logs** (also: activity-logs, member-logs, audit-log, logs): joins, leaves, edited and deleted messages, nicknames, role and channel changes, voice, invites, members accepting the rules, and every staff command that was run.

"By" comes from the audit log, so give the bot **View Audit Log**. If there is no #mod-logs the moderation lines go to #server-logs, then to #staff-chat. The server stream only ever goes to #server-logs.
`/staff-rooms` creates whatever is missing (#mod-logs, #server-logs, #staff-commands) after asking.
