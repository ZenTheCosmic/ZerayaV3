const fs = require("node:fs");
const path = require("node:path");
const logger = require("../utils/logger");

module.exports = function loadEvents(client, player) {
  const eventsPath = path.join(__dirname, "..", "events");

  for (const file of fs.readdirSync(eventsPath).filter((name) => name.endsWith(".js"))) {
    const event = require(path.join(eventsPath, file));
    if (!event.name || typeof event.execute !== "function") {
      logger.warn(`Skipped invalid event file: ${file}`);
      continue;
    }

    const listener = (...args) => event.execute(...args, client, player);
    if (event.once) client.once(event.name, listener);
    else client.on(event.name, listener);

    logger.info(`Loaded event: ${event.name}`);
  }
};
