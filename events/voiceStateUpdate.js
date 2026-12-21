const { Events, ChannelType, PermissionsBitField } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
const logger = require("../utils/logger");
const { useQueue } = require("discord-player");
const { refreshPanel } = require("../utils/musicPanel");

const settingsPath = path.join(__dirname, "..", "data", "tempvoice.json");
function readSettings() {
  try { return JSON.parse(fs.readFileSync(settingsPath, "utf8")); }
  catch { return {}; }
}
function writeSettings(settings) {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
}

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState, client, player) {
    const guild = newState.guild;
    const guildId = guild.id;

    // Persistent music connection: pause when the last human leaves and resume when one returns.
    try {
      const botVoice = guild.members.me?.voice?.channel;
      if (botVoice) {
        const humans = botVoice.members.filter((member) => !member.user.bot).size;
        const queue = player?.context?.provide
          ? await player.context.provide({ guild }, () => useQueue(guildId))
          : null;
        if (queue?.currentTrack) {
          if (humans === 0 && !queue.node.isPaused()) await queue.node.setPaused(true);
          if (humans > 0 && queue.node.isPaused()) await queue.node.setPaused(false);
        }
      }
    } catch (error) {
      logger.warn("Persistent music voice handler failed:", error);
    }

    const settings = readSettings();
    const config = settings[guildId];
    if (!config) return;
    if (!Array.isArray(config.managedChannelIds)) config.managedChannelIds = [];

    // Remove an empty room after its last member leaves.
    if (oldState.channelId && config.managedChannelIds.includes(oldState.channelId)) {
      const oldChannel = oldState.guild.channels.cache.get(oldState.channelId)
        || await oldState.guild.channels.fetch(oldState.channelId).catch(() => null);
      if (oldChannel?.type === ChannelType.GuildVoice && oldChannel.members.size === 0) {
        await oldChannel.delete("Temporary voice room is empty").catch((error) =>
          logger.warn("Could not delete empty temporary voice room:", error));
        config.managedChannelIds = config.managedChannelIds.filter((id) => id !== oldState.channelId);
        settings[guildId] = config;
        writeSettings(settings);
      }
    }

    if (newState.channelId !== config.joinChannelId || oldState.channelId === newState.channelId) return;
    const member = newState.member;
    if (!member || member.user.bot) return;

    try {
      const room = await newState.guild.channels.create({
        name: `${member.user.username}'s room`.slice(0, 100),
        type: ChannelType.GuildVoice,
        parent: config.categoryId || undefined,
        permissionOverwrites: [
          {
            id: member.id,
            allow: [PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers, PermissionsBitField.Flags.Connect]
          }
        ],
        reason: `Temporary voice room for ${member.user.tag}`
      });
      config.managedChannelIds.push(room.id);
      settings[guildId] = config;
      writeSettings(settings);
      await member.voice.setChannel(room, "Created temporary voice room");
    } catch (error) {
      logger.error("TempVoice room creation failed:", error);
    }
  }
};
