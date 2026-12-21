const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require("discord.js");
const { buildCustomEmbed } = require("../../utils/embeds");

function parsePrefix(message, args) {
  // Split on | so the legacy !embed syntax remains familiar.
  const raw = message.content.slice(message.client.config.prefix.length + "embed".length).trim();
  const parts = raw.split("|").map((part) => part.trim());
  let color = "#480FB4";
  let title;
  let description;
  let optionStart = 2;

  if (parts[0]?.startsWith("#")) {
    color = parts[0];
    title = parts[1];
    description = parts[2];
    optionStart = 3;
  } else {
    title = parts[0];
    description = parts[1];
    optionStart = 2;
  }

  const options = {};
  for (const part of parts.slice(optionStart)) {
    const splitAt = part.indexOf(":");
    if (splitAt === -1) {
      if (part.toLowerCase() === "icon") options.icon = true;
      continue;
    }
    const key = part.slice(0, splitAt).trim().toLowerCase();
    const value = part.slice(splitAt + 1).trim();
    if (value) options[key] = value;
  }

  const mentionedUser = message.mentions.users.first() || message.author;
  if (description) {
    description = description
      .replaceAll("{user.mention}", `<@${mentionedUser.id}>`)
      .replaceAll("{user.avatar}", mentionedUser.displayAvatarURL({ extension: "png", size: 256 }));
  }

  return {
    color,
    title,
    description,
    authorName: options.author,
    authorIcon: options.authoricon,
    thumbnail: options.thumbnail === "{user.avatar}"
      ? mentionedUser.displayAvatarURL({ extension: "png", size: 256 })
      : options.thumbnail,
    image: options.image,
    footerText: options.footer,
    footerIcon: options.footericon,
    iconUser: options.icon ? message.author : null
  };
}

function validate(data) {
  if (!data.title || !data.description) return "Please provide both a title and description.";
  if (data.title.length > 256) return "The title must be 256 characters or fewer.";
  if (data.description.length > 4096) return "The description must be 4,096 characters or fewer.";
  if (!/^#?[0-9a-fA-F]{6}$/.test(data.color)) return "Color must be a hex value like #480FB4.";
  return null;
}

async function sendEmbed(target, data, deleteOriginal = false) {
  const problem = validate(data);
  if (problem) return target.reply({ content: problem, flags: MessageFlags.Ephemeral }).catch(() => {});

  try {
    const embed = buildCustomEmbed({
      ...data,
      color: parseInt(data.color.replace("#", ""), 16)
    });
    if (deleteOriginal && target.deletable) await target.delete().catch(() => {});
    return await target.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch {
    const response = "I couldn't build that embed. Check that image and icon links are valid HTTP/HTTPS URLs.";
    if (target.reply) return target.reply({ content: response, flags: MessageFlags.Ephemeral }).catch(() => {});
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("embed")
    .setDescription("Create a custom Zeraya embed.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addStringOption((o) => o.setName("title").setDescription("Embed title").setRequired(true).setMaxLength(256))
    .addStringOption((o) => o.setName("description").setDescription("Embed description").setRequired(true).setMaxLength(4096))
    .addStringOption((o) => o.setName("color").setDescription("Hex color, for example #480FB4").setRequired(false))
    .addStringOption((o) => o.setName("footer").setDescription("Footer text").setRequired(false).setMaxLength(2048)),
  prefixName: "embed",
  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({ content: "You need **Manage Messages** to use this command.", flags: MessageFlags.Ephemeral });
    }
    const data = {
      title: interaction.options.getString("title"),
      description: interaction.options.getString("description"),
      color: interaction.options.getString("color") || "#480FB4",
      footerText: interaction.options.getString("footer")
    };
    const problem = validate(data);
    if (problem) return interaction.reply({ content: problem, flags: MessageFlags.Ephemeral });
    const embed = buildCustomEmbed({
      ...data,
      color: parseInt(data.color.replace("#", ""), 16)
    });
    await interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
  },
  async executePrefix(message) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply("You need **Manage Messages** to use this command.");
    }
    const data = parsePrefix(message);
    const problem = validate(data);
    if (problem) return message.reply(`Usage: \`!embed #480FB4 | Title | Description\`\n${problem}`);
    const embed = buildCustomEmbed({
      ...data,
      color: parseInt(data.color.replace("#", ""), 16)
    });
    await message.delete().catch(() => {});
    await message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  }
};
