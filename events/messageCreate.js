const { Events } = require("discord.js");
const logger = require("../utils/logger");

module.exports = {
  name: Events.MessageCreate,
  async execute(message, client) {
    if (!message.guild || message.author.bot) return;

    client.afk ??= new Map();
    const ownKey = `${message.guild.id}:${message.author.id}`;
    if (client.afk.has(ownKey)) {
      client.afk.delete(ownKey);
      await message.reply("👋 Welcome back! Your AFK status has been cleared.").catch(() => {});
    }

    for (const user of message.mentions.users.values()) {
      const afk = client.afk.get(`${message.guild.id}:${user.id}`);
      if (afk) {
        await message.reply(`💤 **${user.username}** is AFK: ${afk.reason}`).catch(() => {});
        break;
      }
    }

    const prefix = client.config.prefix;
    if (!message.content.startsWith(prefix)) return;

    const body = message.content.slice(prefix.length).trim();
    if (!body) return;

    const [name, ...args] = body.split(/\s+/);
    const command = [...client.commands.values()].find(
      (item) => item.prefixName === name.toLowerCase()
    );

    if (!command?.executePrefix) return;

    try {
      await command.executePrefix(message, args, client);
    } catch (error) {
      logger.error(`Prefix command ${name} failed:`, error);
      await message.reply("Something went wrong while running that command.").catch(() => {});
    }
  }
};
