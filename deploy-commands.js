
require("dotenv").config();

const { REST, Routes } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");

const token =
  process.env.BOT_TOKEN ||
  process.env.Zeraya ||
  process.env.Zeraya_Bot;

const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId) {
  console.error("Missing bot token or CLIENT_ID.");
  process.exit(1);
}

const commands = [];
const commandsPath = path.join(__dirname, "commands");

for (const category of fs.readdirSync(commandsPath)) {
  const categoryPath = path.join(commandsPath, category);

  if (!fs.statSync(categoryPath).isDirectory()) continue;

  for (const file of fs.readdirSync(categoryPath)) {
    if (!file.endsWith(".js")) continue;

    const command = require(path.join(categoryPath, file));

    if (command.data) {
      commands.push(command.data.toJSON());
    }
  }
}

const rest = new REST({ version: "10" }).setToken(token);

(async () => {
  try {
    console.log("Replacing old server commands...");

    const route = guildId
      ? Routes.applicationGuildCommands(clientId, guildId)
      : Routes.applicationCommands(clientId);
    await rest.put(route, { body: commands });

    console.log(
      `Success! Registered ${commands.length} current Zeraya commands ${guildId ? `for guild ${guildId}` : "globally"}.`
    );
  } catch (error) {
    console.error("Command deployment failed:", error);
    process.exitCode = 1;
  }
})();
