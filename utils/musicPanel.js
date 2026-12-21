const fs = require('node:fs');
const path = require('node:path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { useQueue } = require('discord-player');

const file = path.join(__dirname, '..', 'data', 'music-panels.json');
function readPanels() {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}
function savePanels(data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function panelEmbed(guild, queueOverride = null) {
  let queue = queueOverride;
  if (!queue) { try { queue = useQueue(guild.id); } catch {} }
  const track = queue?.currentTrack;
  const embed = new EmbedBuilder()
    .setColor(0x480FB4)
    .setTitle('🎵 ZERAYA MUSIC')
    .setDescription(track
      ? `**Now Playing**\n[${track.title}](${track.url})\n${track.author || 'Unknown artist'} · ${track.duration || 'Unknown duration'}\n\nUse the buttons below to control playback.`
      : '**Nothing is playing right now.**\nPress **Search / Add** or use `/music play` to start listening.')
    .addFields({ name: 'Playback', value: '⏮ Previous · ⏯ Pause / Resume · ⏭ Skip · ⏹ Stop' },
      { name: 'Music', value: '📜 Queue · ➕ Add · 🔍 Search · 🔁 Loop · 🔀 Shuffle' },
      { name: 'Controls', value: '🔊 Volume · 👋 Leave' })
    .setFooter({ text: 'Zeraya V3 · Music Control Panel' });
  return embed;
}
function panelRows() {
  const b = (id, label, emoji, style = ButtonStyle.Secondary) =>
    new ButtonBuilder().setCustomId(`music:${id}`).setLabel(label).setEmoji(emoji).setStyle(style);
  return [
    new ActionRowBuilder().addComponents(
      b('previous', 'Previous', '⏮️'), b('pause', 'Pause / Resume', '⏯️', ButtonStyle.Primary),
      b('skip', 'Skip', '⏭️'), b('stop', 'Stop', '⏹️', ButtonStyle.Danger)),
    new ActionRowBuilder().addComponents(
      b('queue', 'Queue', '📜'), b('add', 'Add Track', '➕', ButtonStyle.Success),
      b('search', 'Search', '🔍'), b('loop', 'Loop', '🔁'), b('shuffle', 'Shuffle', '🔀')),
    new ActionRowBuilder().addComponents(
      b('volume', 'Volume', '🔊'), b('leave', 'Leave Voice', '👋', ButtonStyle.Danger))
  ];
}
async function refreshPanel(guild, client, queue = null) {
  const saved = readPanels()[guild.id];
  if (!saved) return;
  const channel = await client.channels.fetch(saved.channelId).catch(() => null);
  if (!channel?.isTextBased()) return;
  const message = await channel.messages.fetch(saved.messageId).catch(() => null);
  if (message) await message.edit({ embeds: [panelEmbed(guild, queue)], components: panelRows() }).catch(() => {});
}
function registerPanel(guildId, channelId, messageId) {
  const panels = readPanels();
  panels[guildId] = { channelId, messageId };
  savePanels(panels);
}
module.exports = { panelEmbed, panelRows, refreshPanel, registerPanel };
