const { Events, MessageFlags } = require("discord.js");
const logger = require("../utils/logger");

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction, client, player) {
    try {
      if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        // Discord Player hooks can now resolve the active guild and queue.
        if (player && interaction.guild) {
          await player.context.provide({ guild: interaction.guild }, () => command.execute(interaction, client));
        } else {
          await command.execute(interaction, client);
        }
        return;
      }

      if (interaction.isButton() || interaction.isModalSubmit()) {
        if (interaction.customId.startsWith("voice:")) {
          const command = client.commands.get("voice");
          if (command?.handleComponent) await command.handleComponent(interaction, client);
          return;
        }
        if (interaction.customId.startsWith("music:")) {
          const command = client.commands.get("music");
          if (command?.handleComponent) {
            await player.context.provide({ guild: interaction.guild }, () => command.handleComponent(interaction, client));
          }
          return;
        }
        if (interaction.customId.startsWith("musicmodal:")) {
          const command = client.commands.get("music");
          if (command?.handleModal) {
            await player.context.provide({ guild: interaction.guild }, () => command.handleModal(interaction, client));
          }
        }
      }
    } catch (error) {
      logger.error("Interaction failed:", error);
      const payload = {
        content: "Something went wrong while handling that interaction.",
        flags: MessageFlags.Ephemeral
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload).catch(() => {});
      } else {
        await interaction.reply(payload).catch(() => {});
      }
    }
  }
};
