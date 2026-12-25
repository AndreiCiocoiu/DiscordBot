// Roles people give themselves: a ping for updates, for finding players, for giveaways.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('./config');
const { say } = require('./util');
const logs = require('./logs');

function pingRole(guild, id) {
  const p = config.pings.find((x) => x.id === id);
  return (p && guild.roles.cache.find((r) => !r.managed && r.name.toLowerCase() === p.role.toLowerCase())) || null;
}

// green = you have it. `has` says what changed just now (the member itself may still be the old one)
function row(guild, member, has = {}) {
  const list = config.pings.map((p) => [p, pingRole(guild, p.id)]).filter(([, r]) => r);
  if (!list.length) return null;
  return new ActionRowBuilder().addComponents(list.map(([p, r]) => {
    const on = has[p.id] ?? member.roles.cache.has(r.id);
    return new ButtonBuilder().setCustomId('ping:' + p.id).setLabel(on ? `${p.role}: on` : p.role).setStyle(on ? ButtonStyle.Success : ButtonStyle.Secondary);
  }));
}

async function press(interaction) {
  const id = interaction.customId.split(':')[1];
  const role = pingRole(interaction.guild, id);
  if (!role) return say(interaction, 'That role is gone. Tell a mod.');
  const on = !interaction.member.roles.cache.has(role.id);
  try {
    logs.ignoreRoleFor(interaction.member.id);
    await interaction.member.roles[on ? 'add' : 'remove'](role, 'picked it themselves');
  } catch (e) {
    return say(interaction, 'I couldn\'t change that. Tell a mod (my role has to sit above it).');
  }
  return interaction.update({ components: [row(interaction.guild, interaction.member, { [id]: on })] });
}

module.exports = { pingRole, row, press };
