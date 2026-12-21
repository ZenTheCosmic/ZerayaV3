const { Events, EmbedBuilder } = require("discord.js");

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member, client) {
    const channel = await member.guild.channels.fetch(client.config.channels.leave).catch(() => null);
    if (!channel?.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(client.config.colors.farewell)
      .setTitle(`🌙 Farewell from ${member.guild.name}`)
      .setDescription(`${member.user} has left the server.\n\nThanks for being part of our journey 💜\nYou'll always be welcome back anytime.`)
      .setThumbnail(member.user.displayAvatarURL({ extension: "png", size: 256 }))
      .setTimestamp();

    await channel.send({ embeds: [embed] }).catch((error) => {
      require("../utils/logger").error("Could not send leave message:", error);
    });
  }
};
