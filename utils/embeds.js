const { EmbedBuilder } = require("discord.js");

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function buildCustomEmbed({
  color,
  title,
  description,
  authorName,
  authorIcon,
  thumbnail,
  image,
  footerText,
  footerIcon,
  iconUser
}) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description);

  if (authorName) {
    embed.setAuthor({
      name: authorName,
      ...(authorIcon ? { iconURL: authorIcon } : {})
    });
  }

  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);

  if (footerText) {
    embed.setFooter({
      text: footerText,
      ...(footerIcon ? { iconURL: footerIcon } : {})
    });
  }

  if (iconUser && !thumbnail) {
    embed.setThumbnail(iconUser.displayAvatarURL({ extension: "png", size: 256 }));
  }

  return embed;
}

module.exports = { buildCustomEmbed, validHttpUrl };
