// The buttons under a bug report or an idea. Staff press one, everybody sees what came of it, and whoever wrote it gets a DM.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const { isStaff, say } = require('./util');
const { dm } = require('./modlog');

const KINDS = {
  bug: {
    looking: { label: 'Looking at it', color: 0xffc93c },
    fixed: { label: 'Fixed', color: 0x57f287, end: true, tell: 'The bug you reported is fixed. Thanks for telling us!' },
    cant: { label: 'Can\'t find it', color: 0x95a5a6, end: true, tell: 'We couldn\'t make the bug you reported happen. If it happens again, a video helps a lot.' },
  },
  idea: {
    planned: { label: 'We\'ll do it', color: 0xffc93c, tell: 'We\'re going to build your idea!' },
    done: { label: 'It\'s in the game', color: 0x57f287, end: true, tell: 'Your idea is in the game now. Thank you!' },
    no: { label: 'Not for us', color: 0x95a5a6, end: true },
  },
};

function row(kind, userId, now) {
  return new ActionRowBuilder().addComponents(Object.entries(KINDS[kind]).filter(([id]) => id !== now).map(([id, s]) => new ButtonBuilder()
    .setCustomId(`status:${kind}:${id}:${userId}`).setLabel(s.label).setStyle(s.color === 0x57f287 ? ButtonStyle.Success : ButtonStyle.Secondary)));
}

async function press(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Those buttons are for staff.');
  const [, kind, id, userId] = interaction.customId.split(':');
  const s = KINDS[kind]?.[id];
  if (!s) return say(interaction, 'I don\'t know that one any more.');
  const e = EmbedBuilder.from(interaction.message.embeds[0]).setColor(s.color);
  const fields = (e.data.fields || []).filter((f) => f.name !== 'Status');
  e.setFields(...fields, { name: 'Status', value: s.label, inline: true });
  await interaction.update({ embeds: [e], components: s.end ? [] : [row(kind, userId, id)] });
  if (s.tell) {
    const user = await interaction.client.users.fetch(userId).catch(() => null);
    if (user) await dm(user, `${s.tell}\n${interaction.message.url}`);
  }
  return null;
}

module.exports = { row, press };
