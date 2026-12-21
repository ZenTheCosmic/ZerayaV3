const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");

async function banMember(guild, user, reason) {
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (member && !member.bannable) {
    throw new Error("I cannot ban this member. Check my role position and Ban Members permission.");
  }
  await guild.members.ban(user.id, { reason: reason || "No reason provided" });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Ban a member from this server.")
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName("user").setDescription("Member to ban").setRequired(true))
    .addStringOption((o) => o.setName("reason").setDescription("Reason for the ban").setRequired(false).setMaxLength(400)),
  prefixName: "ban",
  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) {
      return interaction.reply({ content: "You need **Ban Members** to use this command.", flags: MessageFlags.Ephemeral });
    }
    const user = interaction.options.getUser("user");
    const reason = interaction.options.getString("reason") || "No reason provided";
    try {
      await banMember(interaction.guild, user, reason);
      await interaction.reply({ content: `🔨 Banned **${user.tag}**. Reason: ${reason}`, flags: MessageFlags.Ephemeral });
    } catch (error) {
      await interaction.reply({ content: error.message || "The ban failed.", flags: MessageFlags.Ephemeral });
    }
  },
  async executePrefix(message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
      return message.reply("You need **Ban Members** to use this command.");
    }
    const id = args[0]?.replace(/[<@!>]/g, "");
    if (!/^\d{17,20}$/.test(id || "")) {
      return message.reply("Usage: `!ban @member-or-user-ID [reason]`");
    }
    const reason = args.slice(1).join(" ") || "No reason provided";
    try {
      const user = await message.client.users.fetch(id);
      await banMember(message.guild, user, reason);
      await message.reply(`🔨 Banned **${user.tag}**. Reason: ${reason}`);
    } catch (error) {
      await message.reply(error.message || "The ban failed.");
    }
  }
};
