const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

async function respond(target) {
  const guild = target.guild;
  const owner = await guild.fetchOwner().catch(() => null);
  const embed = new EmbedBuilder()
    .setColor(0x480FB4)
    .setTitle(`📊 ${guild.name}`)
    .setThumbnail(guild.iconURL({ extension: "png", size: 256 }))
    .addFields(
      { name: "Owner", value: owner ? `${owner.user.tag}` : "Unknown", inline: true },
      { name: "Members", value: `${guild.memberCount}`, inline: true },
      { name: "Channels", value: `${guild.channels.cache.size}`, inline: true },
      { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
      { name: "Server ID", value: guild.id, inline: true }
    )
    .setTimestamp();
  return target.reply({ embeds: [embed] });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("Display information about this server."),
  prefixName: "serverinfo",
  async execute(interaction) { await respond(interaction); },
  async executePrefix(message) { await respond(message); }
};
