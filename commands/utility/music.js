const {
  SlashCommandBuilder,
  ChannelType,
  PermissionsBitField,
  EmbedBuilder,
  MessageFlags,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle
} = require("discord.js");
const { useMainPlayer, useQueue } = require("discord-player");
const logger = require("../../utils/logger");
const { panelEmbed, panelRows, registerPanel, refreshPanel } = require("../../utils/musicPanel");

const EPHEMERAL = { flags: MessageFlags.Ephemeral };

function getQueue(interaction) {
  return useQueue(interaction.guildId);
}

function requireVoiceChannel(interaction) {
  const channel = interaction.member?.voice?.channel;
  if (!channel || channel.type !== ChannelType.GuildVoice) {
    return { error: "Join a voice channel first, then use the music command." };
  }

  const botMember = interaction.guild.members.me;
  if (botMember?.voice?.channel && botMember.voice.channelId !== channel.id) {
    return { error: `I'm already playing in ${botMember.voice.channel}. Join that channel to control the music.` };
  }

  const permissions = channel.permissionsFor(botMember);
  if (!permissions?.has([PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak])) {
    return { error: "I need **Connect** and **Speak** permissions in your voice channel." };
  }

  return { channel };
}

function noQueue(interaction) {
  return interaction.reply({ content: "There isn't an active music session in this server.", ...EPHEMERAL });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("music")
    .setDescription("Zeraya music player controls.")
    .addSubcommand((sub) => sub.setName("join").setDescription("Join your voice channel and open the Zeraya music control panel."))
    .addSubcommand((sub) => sub.setName("panel").setDescription("Post or refresh the permanent Zeraya music control panel."))
    .addSubcommand((sub) => sub
      .setName("play")
      .setDescription("Search for a supported track or paste a supported audio link.")
      .addStringOption((option) => option
        .setName("query")
        .setDescription("Track name or supported SoundCloud/audio URL")
        .setRequired(true)
        .setMaxLength(500)))
    .addSubcommand((sub) => sub.setName("pause").setDescription("Pause the current track."))
    .addSubcommand((sub) => sub.setName("resume").setDescription("Resume the current track."))
    .addSubcommand((sub) => sub.setName("skip").setDescription("Skip the current track."))
    .addSubcommand((sub) => sub.setName("stop").setDescription("Stop playback and clear the queue."))
    .addSubcommand((sub) => sub.setName("queue").setDescription("Show the current track and upcoming queue."))
    .addSubcommand((sub) => sub.setName("nowplaying").setDescription("Show the track currently playing."))
    .addSubcommand((sub) => sub
      .setName("volume")
      .setDescription("Set the music volume (0–100).")
      .addIntegerOption((option) => option
        .setName("level")
        .setDescription("Volume percentage")
        .setMinValue(0)
        .setMaxValue(100)
        .setRequired(true)))
    .addSubcommand((sub) => sub
      .setName("loop")
      .setDescription("Set the repeat mode.")
      .addStringOption((option) => option
        .setName("mode")
        .setDescription("Choose what to repeat")
        .setRequired(true)
        .addChoices(
          { name: "Off", value: "0" },
          { name: "Current track", value: "1" },
          { name: "Entire queue", value: "2" }
        )))
    .addSubcommand((sub) => sub.setName("shuffle").setDescription("Shuffle the upcoming tracks."))
    .addSubcommand((sub) => sub.setName("leave").setDescription("Stop playback and make Zeraya leave the voice channel.")),

  async execute(interaction) {
    if (!interaction.inGuild()) {
      return interaction.reply({ content: "Music commands can only be used in a server.", ...EPHEMERAL });
    }

    const action = interaction.options.getSubcommand();

    if (action === "join") {
      const voice = requireVoiceChannel(interaction);
      if (voice.error) return interaction.reply({ content: voice.error, ...EPHEMERAL });
      const textChannel = interaction.channel;
      if (!textChannel?.isTextBased()) return interaction.reply({ content: "Use this command in a text channel so I can open the music panel.", ...EPHEMERAL });
      const textPermissions = textChannel.permissionsFor(interaction.guild.members.me);
      if (!textPermissions?.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
        return interaction.reply({ content: "I need View Channel, Send Messages, and Embed Links permissions in this text channel to open the music panel.", ...EPHEMERAL });
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const player = useMainPlayer();
        let queue = useQueue(interaction.guildId);
        if (!queue) {
          queue = player.nodes.create(interaction.guild, {
            metadata: { channel: textChannel },
            leaveOnEnd: false,
            leaveOnEmpty: false,
            leaveOnStop: false,
            skipOnNoStream: true
          });
        }
        if (!queue.connection) await queue.connect(voice.channel);
        const panelMessage = await textChannel.send({
          content: `🎵 **Zeraya joined ${voice.channel.name}!** Use the controls below or press **Add Track** to start listening.`,
          embeds: [panelEmbed(interaction.guild, queue)],
          components: panelRows()
        });
        registerPanel(interaction.guildId, textChannel.id, panelMessage.id);
        return interaction.editReply(`✅ Joined **${voice.channel.name}** and opened the music control panel in ${textChannel}.`);
      } catch (error) {
        logger.error("Music join failed:", error);
        return interaction.editReply("I couldn't join the voice channel. Check my Connect and Speak permissions, then try again.");
      }
    }

    if (action === "panel") {
      const channel = interaction.channel;
      if (!channel?.isTextBased()) return interaction.reply({ content: "Use this command in a text channel.", ...EPHEMERAL });
      const permissions = channel.permissionsFor(interaction.guild.members.me);
      if (!permissions?.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
        return interaction.reply({ content: "I need View Channel, Send Messages, and Embed Links permissions here.", ...EPHEMERAL });
      }
      const message = await channel.send({ embeds: [panelEmbed(interaction.guild)], components: panelRows() });
      registerPanel(interaction.guildId, channel.id, message.id);
      return interaction.reply({ content: `🎵 Zeraya's music panel is ready in ${channel}.`, ...EPHEMERAL });
    }

    if (action === "play") {
      const voice = requireVoiceChannel(interaction);
      if (voice.error) return interaction.reply({ content: voice.error, ...EPHEMERAL });

      const query = interaction.options.getString("query", true);
      await interaction.deferReply();

      try {
        const player = useMainPlayer();
        const result = await player.play(voice.channel, query, {
          nodeOptions: {
            metadata: { channel: interaction.channel },
            leaveOnEnd: false,
            leaveOnEmpty: false,
            leaveOnStop: false,
            skipOnNoStream: true
          }
        });

        await refreshPanel(interaction.guild, interaction.client);
        return interaction.editReply(`🎶 Added **${result.track.title}** to the Zeraya music queue.`);
      } catch (error) {
        logger.error("Music play failed:", error);
        return interaction.editReply("I couldn't play that request. Try a supported SoundCloud track or an audio link you have permission to use.");
      }
    }

    const queue = getQueue(interaction);
    if (!queue && action === "leave") {
      await interaction.guild.members.me?.voice?.disconnect().catch(() => {});
      return interaction.reply("👋 Zeraya left the voice channel.");
    }
    if (!queue) return noQueue(interaction);

    if (action !== "queue" && action !== "nowplaying") {
      const voice = requireVoiceChannel(interaction);
      if (voice.error) return interaction.reply({ content: voice.error, ...EPHEMERAL });
    }

    switch (action) {
      case "pause":
        if (!queue.currentTrack) return interaction.reply({ content: "There isn't a track to pause.", ...EPHEMERAL });
        await queue.node.setPaused(true);
        return interaction.reply("⏸️ Playback paused.");

      case "resume":
        if (!queue.currentTrack) return interaction.reply({ content: "There isn't a track to resume.", ...EPHEMERAL });
        await queue.node.setPaused(false);
        return interaction.reply("▶️ Playback resumed.");

      case "skip":
        if (!queue.currentTrack) return interaction.reply({ content: "There isn't a track to skip.", ...EPHEMERAL });
        queue.node.skip();
        return interaction.reply("⏭️ Skipped the current track.");

      case "stop":
      case "leave":
        await queue.delete();
        return interaction.reply(action === "leave"
          ? "👋 Stopped playback and left the voice channel."
          : "⏹️ Playback stopped and the queue was cleared.");

      case "queue": {
        const current = queue.currentTrack;
        const upcoming = queue.tracks.toArray().slice(0, 10);
        const embed = new EmbedBuilder()
          .setColor(0x480FB4)
          .setTitle("🎵 ZERAYA MUSIC QUEUE")
          .setDescription(current
            ? `**Now playing:** [${current.title}](${current.url})\n**Requested by:** ${current.requestedBy?.username || "Unknown"}`
            : "Nothing is playing right now.")
          .addFields({
            name: `Up next (${queue.tracks.size})`,
            value: upcoming.length
              ? upcoming.map((track, index) => `**${index + 1}.** [${track.title}](${track.url})`).join("\n").slice(0, 1024)
              : "The queue is empty."
          })
          .setFooter({ text: "Zeraya V3 Music" });
        return interaction.reply({ embeds: [embed] });
      }

      case "nowplaying": {
        const track = queue.currentTrack;
        if (!track) return interaction.reply({ content: "Nothing is playing right now.", ...EPHEMERAL });
        const embed = new EmbedBuilder()
          .setColor(0x480FB4)
          .setTitle("🎶 NOW PLAYING")
          .setDescription(`[${track.title}](${track.url})`)
          .addFields(
            { name: "Artist / uploader", value: track.author || "Unknown", inline: true },
            { name: "Duration", value: track.duration || "Unknown", inline: true },
            { name: "Requested by", value: track.requestedBy?.username || "Unknown", inline: true }
          )
          .setFooter({ text: "Zeraya V3 Music" });
        return interaction.reply({ embeds: [embed] });
      }

      case "volume": {
        const level = interaction.options.getInteger("level", true);
        await queue.node.setVolume(level);
        return interaction.reply(`🔊 Music volume set to **${level}%**.`);
      }

      case "loop": {
        const mode = Number(interaction.options.getString("mode", true));
        queue.setRepeatMode(mode);
        const labels = ["Off", "Current track", "Entire queue"];
        return interaction.reply(`🔁 Repeat mode: **${labels[mode]}**.`);
      }

      case "shuffle":
        if (!queue.tracks.size) return interaction.reply({ content: "There are no upcoming tracks to shuffle.", ...EPHEMERAL });
        queue.tracks.shuffle();
        return interaction.reply("🔀 Shuffled the upcoming tracks.");

      default:
        return interaction.reply({ content: "Unknown music action.", ...EPHEMERAL });
    }
  },

  async handleComponent(interaction, client) {
    const action = interaction.customId.split(":")[1];
    const guild = interaction.guild;
    if (!guild) return interaction.reply({ content: "This panel only works inside a server.", ...EPHEMERAL });
    const memberChannel = interaction.member?.voice?.channel;
    const botChannel = guild.members.me?.voice?.channel;
    if (["pause", "skip", "stop", "previous", "shuffle", "loop", "volume", "leave", "add", "search"].includes(action)) {
      if (!memberChannel) return interaction.reply({ content: "Join a voice channel first to use these controls.", ...EPHEMERAL });
      if (botChannel && botChannel.id !== memberChannel.id) return interaction.reply({ content: `Join ${botChannel} to control Zeraya's music.`, ...EPHEMERAL });
    }
    const queue = getQueue(interaction);
    if (action === "search" || action === "add" || action === "volume") {
      const modal = new ModalBuilder().setCustomId(`musicmodal:${action}`).setTitle(action === "volume" ? "Set Music Volume" : "Add Music");
      const input = new TextInputBuilder().setCustomId("value").setLabel(action === "volume" ? "Volume (0–100)" : "Song name or supported audio URL")
        .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(action === "volume" ? 3 : 500);
      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }
    if (action === "queue") {
      if (!queue) return interaction.reply({ content: "The music queue is empty.", ...EPHEMERAL });
      const current = queue.currentTrack;
      const upcoming = queue.tracks.toArray().slice(0, 10);
      const lines = upcoming.map((t, i) => `${i + 1}. **${t.title}**`).join("\n");
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x480FB4).setTitle("📜 Zeraya Queue")
        .setDescription(current ? `**Now:** ${current.title}\n\n**Up next**\n${lines || "No upcoming tracks."}` : "Nothing is playing.")] , ...EPHEMERAL });
    }
    if (!queue && action !== "leave") return interaction.reply({ content: "There is no active music session.", ...EPHEMERAL });
    switch (action) {
      case "pause": await queue.node.setPaused(!queue.node.isPaused()); break;
      case "skip": queue.node.skip(); break;
      case "stop": await queue.delete(); break;
      case "shuffle": if (!queue.tracks.size) return interaction.reply({ content: "No upcoming tracks to shuffle.", ...EPHEMERAL }); queue.tracks.shuffle(); break;
      case "loop": { const next = (queue.repeatMode + 1) % 3; queue.setRepeatMode(next); break; }
      case "leave":
        if (queue) await queue.delete();
        else await guild.members.me?.voice?.disconnect().catch(() => {});
        break;
      case "previous":
        if (queue.history?.back) { await queue.history.back(); break; }
        return interaction.reply({ content: "There is no previous track available in this session.", ...EPHEMERAL });
      default: return interaction.reply({ content: "Unknown music control.", ...EPHEMERAL });
    }
    await interaction.reply({ content: `✅ ${action === "pause" ? (queue.node.isPaused() ? "Paused" : "Resumed") : action === "leave" ? "Stopped and disconnected" : `${action[0].toUpperCase()}${action.slice(1)} complete`}.`, ...EPHEMERAL });
    await refreshPanel(guild, client);
  },

  async handleModal(interaction) {
    const action = interaction.customId.split(":")[1];
    const value = interaction.fields.getTextInputValue("value").trim();
    if (action === "volume") {
      const level = Number(value);
      if (!Number.isInteger(level) || level < 0 || level > 100) return interaction.reply({ content: "Enter a whole number from 0 to 100.", ...EPHEMERAL });
      const queue = getQueue(interaction);
      if (!queue) return interaction.reply({ content: "There is no active music session.", ...EPHEMERAL });
      await queue.node.setVolume(level);
      return interaction.reply({ content: `🔊 Volume set to ${level}%.`, ...EPHEMERAL });
    }
    const memberChannel = interaction.member?.voice?.channel;
    if (!memberChannel) return interaction.reply({ content: "Join a voice channel first.", ...EPHEMERAL });
    const botChannel = interaction.guild.members.me?.voice?.channel;
    if (botChannel && botChannel.id !== memberChannel.id) return interaction.reply({ content: `Join ${botChannel} first.`, ...EPHEMERAL });
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const player = useMainPlayer();
      const result = await player.play(memberChannel, value, { nodeOptions: {
        metadata: { channel: interaction.channel }, leaveOnEnd: false, leaveOnEmpty: false, leaveOnStop: false, skipOnNoStream: true
      }});
      await interaction.editReply(`🎶 Added **${result.track.title}** to the queue.`);
      await refreshPanel(interaction.guild, interaction.client);
    } catch (error) {
      logger.error("Music panel add failed:", error);
      await interaction.editReply("I couldn't play that request. Try a supported SoundCloud track or permitted audio link.");
    }
  }
};
