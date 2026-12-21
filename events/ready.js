const { Events, ActivityType } = require("discord.js");
const logger = require("../utils/logger");

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    logger.info(`Zeraya is online as ${client.user.tag}`);
    client.user.setActivity("over the community", { type: ActivityType.Watching });
  }
};
