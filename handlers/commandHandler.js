const fs = require("node:fs");
const path = require("node:path");
const logger = require("../utils/logger");

module.exports = function loadCommands(client) {
  const commandsPath = path.join(__dirname, "..", "commands");

  for (const category of fs.readdirSync(commandsPath)) {
    const categoryPath = path.join(commandsPath, category);
    if (!fs.statSync(categoryPath).isDirectory()) continue;

    for (const file of fs.readdirSync(categoryPath).filter((name) => name.endsWith(".js"))) {
      const command = require(path.join(categoryPath, file));
      if (!command.data?.name || typeof command.execute !== "function") {
        logger.warn(`Skipped invalid command file: ${category}/${file}`);
        continue;
      }
      client.commands.set(command.data.name, command);
      logger.info(`Loaded command: ${command.data.name}`);
    }
  }
};
