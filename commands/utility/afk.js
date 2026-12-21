const { SlashCommandBuilder, MessageFlags } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Set or clear your AFK status.")
    .addStringOption((option) => option
      .setName("reason")
      .setDescription("Why you're away (optional)")
      .setMaxLength(180)
      .setRequired(false)),
  prefixName: "afk",
  async execute(interaction, client) {
    const reason = interaction.options.getString("reason") || "AFK";
    client.afk ??= new Map();
    client.afk.set(`${interaction.guildId}:${interaction.user.id}`, {
      reason,
      since: Date.now()
    });
    await interaction.reply({ content: `💤 Your AFK status is on: **${reason}**`, flags: MessageFlags.Ephemeral });
  },
  async executePrefix(message, args, client) {
    client.afk ??= new Map();
    const reason = args.join(" ").slice(0, 180) || "AFK";
    client.afk.set(`${message.guild.id}:${message.author.id}`, {
      reason,
      since: Date.now()
    });
    await message.reply(`💤 Your AFK status is on: **${reason}**`);
  }
};
