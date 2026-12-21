const { SlashCommandBuilder } = require("discord.js");

async function respond(target, client) {
  const sent = await target.reply("Pinging...");
  const latency = sent.createdTimestamp - target.createdTimestamp;
  const apiLatency = Math.round(client.ws.ping);
  await sent.edit(`🏓 Pong! Message: **${latency}ms** | API: **${apiLatency}ms**`);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check Zeraya's response speed."),
  prefixName: "ping",
  async execute(interaction, client) {
    await respond(interaction, client);
  },
  async executePrefix(message, args, client) {
    await respond(message, client);
  }
};
