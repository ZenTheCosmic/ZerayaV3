# Zeraya V3

A modular Discord bot using JavaScript and discord.js v14. Zeraya supports slash commands and selected prefix commands.

## Requirements
- Node.js 20 LTS recommended
- A Discord application and bot
- The bot invited with the permissions required by the enabled features

## Setup
1. Extract the project.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `BOT_TOKEN` and `CLIENT_ID`. Optionally set `GUILD_ID` for faster test-server command updates; leave it blank for global registration.
5. Enable **Server Members Intent** and **Message Content Intent** in the Discord Developer Portal. Voice-state intent is not privileged but the bot must be invited with the relevant voice permissions.
6. Run `npm run deploy` and then `npm start`.

## Commands
| Command | Purpose |
|---|---|
| `/ping`, `!ping` | Check latency |
| `/serverinfo`, `!serverinfo` | Show server information |
| `/ban`, `!ban` | Ban a member |
| `/embed`, `!embed` | Create a custom embed |
| `/afk`, `!afk` | Set an AFK status; cleared when the user next speaks |
| `/voice setup` | Configure the join-to-create voice channel |
| `/voice panel` | Open the interactive Zeraya Voice Manager panel |
| `/voice config` | View current voice settings |
| `/voice disable` | Disable the temporary voice system |
| `/voice reset` | Reset settings and remove empty managed rooms |

## Zeraya Voice Manager
Use `/voice panel` for the interactive management panel, or use `/voice setup` and choose a join-to-create voice channel directly. The panel includes Setup, Configure, Disable, and Refresh buttons. Configure opens a modal that accepts the voice-channel ID and an optional category ID. Members who join the configured trigger channel receive a temporary room; Zeraya moves them into it and deletes managed rooms when they become empty. The bot needs **Manage Channels**, **Move Members**, **View Channel**, and **Connect** permissions. Settings are stored in `data/tempvoice.json`; keep this file on persistent hosting storage. `/voice disable` turns the system off, while `/voice reset` clears its settings. Occupied rooms are left untouched when disabling or resetting.

## Configuration
- Welcome, farewell, and ban-log channel IDs are in `config/config.js`.
- Do not commit `.env`; it contains your bot token.
- AFK statuses are kept in memory and reset when Zeraya restarts.

## Planned V3 expansion
Interactive Embed Studio, ban confirmation controls, further welcome/farewell customization, and music playback are separate follow-up work. Music requires selecting and configuring a supported audio backend on the hosting provider before it can be enabled reliably.

## Zeraya Music (Discord Player)
The `/music` command is powered by Discord Player v7.2 and the official `@discord-player/extractor` package. This build registers SoundCloud and attachment extractors only. Playback is limited to audio the source makes available for streaming and that the user is permitted to play; Spotify and Apple Music are not enabled as streaming sources.

| Command | Purpose |
|---|---|
| `/music join` | Join your current voice channel and automatically post the interactive music panel in the current text channel |
| `/music panel` | Post or refresh the persistent Rythm-style control panel in the current text channel |
| `/music play query:<name or URL>` | Search supported audio or play a supported audio link |
| `/music pause` | Pause playback |
| `/music resume` | Resume playback |
| `/music skip` | Skip the current track |
| `/music stop` | Stop playback and clear the queue |
| `/music queue` | Show current and upcoming tracks |
| `/music nowplaying` | Show the current track |
| `/music volume level:<0-100>` | Set playback volume |
| `/music loop mode:<off/track/queue>` | Change repeat mode |
| `/music shuffle` | Shuffle upcoming tracks |
| `/music leave` | Stop playback and leave voice |

Join a voice channel, then run `/music join` in the text channel where you want the controls. Zeraya joins your voice channel and automatically posts the interactive panel. Use `/music panel` later if you want to post or refresh the panel manually. The panel message is tracked in `data/music-panels.json` and refreshes when playback changes. Keep the `data` folder on persistent hosting storage. Zeraya is configured to remain connected after the queue ends or the voice channel becomes empty; it pauses when the last human leaves and resumes when someone returns. Use the panel Leave button or `/music leave` to disconnect. The bot needs **View Channel**, **Send Messages**, and **Embed Links** in the panel channel, plus **Connect** and **Speak** in the voice channel. Install dependencies with `npm install`; FFmpeg is required for audio transcoding. The project includes `ffmpeg-static` as a fallback, but some hosting platforms may need a compatible system FFmpeg binary. If playback fails on FadeHost, check its Node.js version, architecture, and FFmpeg availability before deploying to the live server.

The bot must be invited with the **Connect** and **Speak** permissions, and the **Guild Voice States** intent must remain enabled in the code. Use `/music` in the same voice channel as Zeraya.
