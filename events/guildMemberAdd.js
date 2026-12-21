const { Events, EmbedBuilder } = require("discord.js");

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member, client) {
    const channel = await member.guild.channels.fetch(client.config.channels.welcome).catch(() => null);
    if (!channel?.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(client.config.colors.primary)
      .setTitle(`🎉 Welcome to ${member.guild.name}!`)
      .setDescription(
        `🌟 Hello ${member} 👋\n\n` +
        `Thank you for joining Zeraya McLegacy 💜\n` +
        `Your adventure with us starts today ✨\n\n` +
        `We hope you'll enjoy the community, make new friends, and create unforgettable moments here 🤝\n\n` +
        `📜 Be sure to check <#${client.config.channels.rules}>\n` +
        `💬 Feel free to introduce yourself in <#${client.config.channels.introductions}>\n\n` +
        `Once again, welcome — and have an amazing time with us 💫`
      )
      .setThumbnail(member.user.displayAvatarURL({ extension: "png", size: 256 }))
      .setFooter({ text: `Member #${member.guild.memberCount}` })
      .setTimestamp();

    await channel.send({ embeds: [embed] }).catch((error) => {
      require("../utils/logger").error("Could not send welcome message:", error);
    });
  }
};
