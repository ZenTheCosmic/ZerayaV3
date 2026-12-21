const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");
const logger = require("../../utils/logger");

const settingsPath = path.join(__dirname, "..", "..", "data", "tempvoice.json");
const EPHEMERAL = { flags: MessageFlags.Ephemeral };

function readSettings() {
  try {
    const parsed = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSettings(settings) {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
}

function hasManageGuild(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
}

function panelEmbed(guild, config) {
  const enabled = Boolean(config?.joinChannelId);
  return new EmbedBuilder()
    .setColor(enabled ? 0x57F287 : 0x747F8D)
    .setTitle("ZERAYA VOICE MANAGER")
    .setDescription("Manage your server's temporary voice rooms from one place.")
    .addFields(
      { name: "Voice system", value: enabled ? "🟢 Enabled" : "⚪ Not configured", inline: true },
      { name: "Join-to-create", value: config?.joinChannelId ? `<#${config.joinChannelId}>` : "Not set", inline: true },
      { name: "Room category", value: config?.categoryId ? `<#${config.categoryId}>` : "Use trigger channel category", inline: true },
      { name: "Active managed rooms", value: String(config?.managedChannelIds?.length || 0), inline: true }
    )
    .setFooter({ text: `${guild.name} • Zeraya V3` })
    .setTimestamp();
}

function panelRows(disablePending = false) {
  if (disablePending) {
    return [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("voice:disable:confirm").setLabel("Confirm disable").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("voice:disable:cancel").setLabel("Cancel").setStyle(ButtonStyle.Secondary)
    )];
  }
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("voice:setup").setLabel("Setup").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("voice:config").setLabel("Configure").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("voice:disable").setLabel("Disable").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("voice:refresh").setLabel("Refresh").setStyle(ButtonStyle.Secondary)
    )
  ];
}

function setupModal() {
  const modal = new ModalBuilder()
    .setCustomId("voice:setup:modal")
    .setTitle("Zeraya Voice Setup");
  const trigger = new TextInputBuilder()
    .setCustomId("join_channel_id")
    .setLabel("Join-to-create voice channel ID")
    .setPlaceholder("Right-click the voice channel and copy its ID")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(20);
  const category = new TextInputBuilder()
    .setCustomId("category_id")
    .setLabel("Category ID (optional)")
    .setPlaceholder("Leave blank to use the trigger channel's category")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(20);
  modal.addComponents(
    new ActionRowBuilder().addComponents(trigger),
    new ActionRowBuilder().addComponents(category)
  );
  return modal;
}

async function removeEmptyManagedRooms(guild, config) {
  const ids = Array.isArray(config?.managedChannelIds) ? config.managedChannelIds : [];
  for (const id of ids) {
    const channel = guild.channels.cache.get(id) || await guild.channels.fetch(id).catch(() => null);
    if (channel?.type === ChannelType.GuildVoice && channel.members.size === 0) {
      await channel.delete("Zeraya Voice Manager settings reset").catch((error) =>
        logger.warn(`Could not remove empty temporary room ${id}:`, error));
    }
  }
}

async function saveSetup(interaction, joinChannel, category) {
  const settings = readSettings();
  const previous = settings[interaction.guildId] || {};
  settings[interaction.guildId] = {
    joinChannelId: joinChannel.id,
    categoryId: category?.id || joinChannel.parentId || null,
    managedChannelIds: Array.isArray(previous.managedChannelIds) ? previous.managedChannelIds : []
  };
  writeSettings(settings);
  return interaction.reply({
    content: `🟢 **Zeraya Voice Manager is ready!**\nMembers who join ${joinChannel} will receive their own temporary voice room.`,
    ...EPHEMERAL
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("voice")
    .setDescription("Manage Zeraya's temporary voice system.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) => sub
      .setName("setup")
      .setDescription("Choose the join-to-create voice channel.")
      .addChannelOption((option) => option
        .setName("join_channel")
        .setDescription("Members join this channel to create a room")
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(true))
      .addChannelOption((option) => option
        .setName("category")
        .setDescription("Category for created rooms (optional)")
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(false)))
    .addSubcommand((sub) => sub.setName("disable").setDescription("Disable the temporary voice system."))
    .addSubcommand((sub) => sub.setName("panel").setDescription("Open the Zeraya Voice Manager panel."))
    .addSubcommand((sub) => sub.setName("config").setDescription("View the current voice settings."))
    .addSubcommand((sub) => sub.setName("reset").setDescription("Reset voice settings and remove empty managed rooms.")),

  async execute(interaction) {
    if (!hasManageGuild(interaction)) {
      return interaction.reply({ content: "You need **Manage Server** permission to use the Voice Manager.", ...EPHEMERAL });
    }

    const action = interaction.options.getSubcommand();
    const settings = readSettings();
    const config = settings[interaction.guildId];

    if (action === "setup") {
      return saveSetup(interaction, interaction.options.getChannel("join_channel"), interaction.options.getChannel("category"));
    }

    if (action === "panel") {
      return interaction.reply({ embeds: [panelEmbed(interaction.guild, config)], components: panelRows(), ...EPHEMERAL });
    }

    if (action === "config") {
      return interaction.reply({ embeds: [panelEmbed(interaction.guild, config)], ...EPHEMERAL });
    }

    if (action === "disable" || action === "reset") {
      await removeEmptyManagedRooms(interaction.guild, config);
      delete settings[interaction.guildId];
      writeSettings(settings);
      return interaction.reply({
        content: action === "disable"
          ? "⚪ **Zeraya Voice Manager has been disabled.** Existing occupied rooms were left untouched."
          : "♻️ **Zeraya Voice Manager settings have been reset.** Existing occupied rooms were left untouched.",
        ...EPHEMERAL
      });
    }
  },

  async handleComponent(interaction) {
    if (!interaction.inGuild() || !hasManageGuild(interaction)) {
      const reply = { content: "You need **Manage Server** permission to use this control.", ...EPHEMERAL };
      if (interaction.isModalSubmit()) return interaction.reply(reply);
      return interaction.reply(reply);
    }

    const settings = readSettings();
    const config = settings[interaction.guildId];

    if (interaction.isButton()) {
      switch (interaction.customId) {
        case "voice:setup":
        case "voice:config":
          return interaction.showModal(setupModal());
        case "voice:refresh":
          return interaction.update({ embeds: [panelEmbed(interaction.guild, config)], components: panelRows() });
        case "voice:disable":
          return interaction.reply({ content: "Are you sure you want to disable the voice system?", components: panelRows(true), ...EPHEMERAL });
        case "voice:disable:cancel":
          return interaction.update({ content: "Disable cancelled.", components: [], embeds: [] });
        case "voice:disable:confirm":
          await removeEmptyManagedRooms(interaction.guild, config);
          delete settings[interaction.guildId];
          writeSettings(settings);
          return interaction.update({ content: "⚪ **Zeraya Voice Manager has been disabled.** Occupied rooms were left untouched.", components: [], embeds: [] });
      }
    }

    if (interaction.isModalSubmit() && interaction.customId === "voice:setup:modal") {
      const joinId = interaction.fields.getTextInputValue("join_channel_id").trim();
      const categoryId = interaction.fields.getTextInputValue("category_id").trim();
      const joinChannel = await interaction.guild.channels.fetch(joinId).catch(() => null);
      const category = categoryId ? await interaction.guild.channels.fetch(categoryId).catch(() => null) : null;
      if (!joinChannel || joinChannel.type !== ChannelType.GuildVoice) {
        return interaction.reply({ content: "I couldn't find that voice channel. Check the channel ID and try again.", ...EPHEMERAL });
      }
      if (categoryId && (!category || category.type !== ChannelType.GuildCategory)) {
        return interaction.reply({ content: "I couldn't find that category. Check the category ID and try again.", ...EPHEMERAL });
      }
      return saveSetup(interaction, joinChannel, category);
    }
  }
};
