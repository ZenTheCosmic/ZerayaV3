const { Events, EmbedBuilder, AuditLogEvent } = require("discord.js");
const logger = require("../utils/logger");

module.exports = {
  name: Events.GuildBanAdd,
  async execute(ban, client) {
    const channelId = client.config.channels.banLogs;
    if (!channelId) return;

    const channel = await ban.guild.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased() || !channel.permissionsFor(ban.guild.members.me)?.has("SendMessages")) {
      logger.warn(`Ban log channel is missing or not writable in ${ban.guild.name}.`);
      return;
    }

    // The GuildBan event does not reliably include who performed the ban.
    // Read the matching recent audit-log entry when the bot has View Audit Log.
    let executor = null;
    let reason = ban.reason || "No reason provided";

    try {
      const audit = await ban.guild.fetchAuditLogs({
        type: AuditLogEvent.MemberBanAdd,
        limit: 6
      });
      const entry = audit.entries.find((item) =>
        item.target?.id === ban.user.id &&
        Date.now() - item.createdTimestamp < 15_000
      );

      if (entry) {
        executor = entry.executor;
        reason = entry.reason || reason;
      }
    } catch (error) {
      logger.warn(`Could not read ban audit log in ${ban.guild.name}:`, error);
    }

    const embed = new EmbedBuilder()
      .setColor(client.config.colors.danger)
      .setTitle("🚫 Member Banned")
      .setDescription(`${ban.user} was banned from **${ban.guild.name}**.`)
      .setThumbnail(ban.user.displayAvatarURL({ extension: "png", size: 256 }))
      .addFields(
        { name: "User", value: `${ban.user.tag}\n\`${ban.user.id}\``, inline: true },
        { name: "Moderator", value: executor ? `${executor.tag}\n\`${executor.id}\`` : "Unknown (audit log unavailable)", inline: true },
        { name: "Reason", value: reason.slice(0, 1024) }
      )
      .setTimestamp();

    await channel.send({ embeds: [embed] }).catch((error) => {
      logger.error("Could not send ban log:", error);
    });
  }
};
