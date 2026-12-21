require("dotenv").config();

const { Client, GatewayIntentBits, Partials } = require("discord.js");
const { Player } = require("discord-player");
const { SoundCloudExtractor, AttachmentExtractor } = require("@discord-player/extractor");
const config = require("./config/config");
const loadEvents = require("./handlers/eventHandler");
const loadCommands = require("./handlers/commandHandler");
const logger = require("./utils/logger");
const { refreshPanel } = require("./utils/musicPanel");

// Prefer a bundled FFmpeg binary when available; otherwise Discord Player uses
// FFmpeg installed on the hosting machine and available on PATH.
try {
  const ffmpegPath = require("ffmpeg-static");
  if (ffmpegPath && !process.env.FFMPEG_PATH) process.env.FFMPEG_PATH = ffmpegPath;
} catch {
  logger.warn("ffmpeg-static is unavailable; checking for system FFmpeg on PATH.");
}

const token = process.env.BOT_TOKEN || process.env.Zeraya_Bot;

if (!token) {
  logger.error("Missing bot token. Add BOT_TOKEN to your .env file.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.User, Partials.GuildMember]
});

client.config = config;
client.commands = new Map();

const player = new Player(client);

player.events.on("playerStart", (queue, track) => {
  const channel = queue.metadata?.channel;
  if (channel) {
    channel.send(`🎵 Now playing: **${track.title}**`).catch((error) =>
      logger.warn("Could not send music now-playing message:", error));
  }
  refreshPanel(queue.guild, client, queue).catch((error) => logger.warn("Could not refresh music panel:", error));
});

player.events.on("audioTrackAdd", (queue) => {
  refreshPanel(queue.guild, client, queue).catch(() => {});
});
player.events.on("emptyQueue", (queue) => {
  refreshPanel(queue.guild, client, queue).catch(() => {});
});

async function startBot() {
  try {
    // Only register extractors that provide playable streams for this build.
    // SoundCloud playback remains subject to the track owner's permissions.
    await player.extractors.register(SoundCloudExtractor);
    await player.extractors.register(AttachmentExtractor);
    logger.info("Discord Player initialized (SoundCloud and attachment sources).");
  } catch (error) {
    logger.error("Music extractors failed to initialize; other bot features will still start:", error);
  }

  loadCommands(client);
  loadEvents(client, player);

  process.on("unhandledRejection", (error) => {
    logger.error("Unhandled promise rejection:", error);
  });

  process.on("uncaughtException", (error) => {
    logger.error("Uncaught exception:", error);
    process.exit(1);
  });

  client.login(token).catch((error) => {
    logger.error("Discord login failed:", error);
    process.exit(1);
  });
}

startBot();
