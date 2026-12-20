// /check -> shows which of your existing channels the bot found, and whether it can write in them.
// It never creates, renames or deletes anything.
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const config = require('../config');
const { findChannel, findMemberRole, say, EPHEMERAL } = require('../util');

const data = new SlashCommandBuilder()
  .setName('check')
  .setDescription('Show which channels the bot is using')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild);

const LABELS = {
  welcome: 'welcome picture',
  rules: 'rules',
  updates: 'Egg Bowling updates (/update)',
  codes: 'Egg Bowling codes',
  pick: 'game picker',
  dinoupdates: 'Mine a Dino updates',
  dinocodes: 'Mine a Dino codes',
  dinobugs: 'Mine a Dino bug reports',
  dinosuggestions: 'Mine a Dino suggestions',
  dinochat: 'Mine a Dino chat',
  bugs: 'bug reports (/bug)',
  suggestions: 'suggestions (/suggest)',
  general: 'general',
  modlogs: 'moderation logs (bans, mutes, warnings, staff commands)',
  serverlogs: 'server logs (joins, messages, roles, channels)',
  staffcommands: 'staff commands room',
  staffchat: 'staff chat',
};

async function execute(interaction) {
  if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return say(interaction, 'Mods only.');
  const guild = interaction.guild;
  await guild.channels.fetch();
  await guild.roles.fetch();
  const me = guild.members.me;
  const lines = [];
  for (const key of Object.keys(config.channels)) {
    const ch = findChannel(guild, key);
    if (!ch) { lines.push(`❌ ${LABELS[key] || key}: not found`); continue; }
    const p = ch.permissionsFor(me);
    const ok = p.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks]);
    lines.push(`${ok ? '✅' : '⚠️'} ${LABELS[key] || key}: ${ch}${ok ? '' : ' (I can\'t write here yet)'}`);
  }
  const games = require('../games');
  for (const g of games.list()) {
    const r = games.role(guild, g);
    lines.push(r ? `${g.emoji} ${g.name} role: ${r}` : `❌ ${g.emoji} ${g.name} role: not made yet (run /studio)`);
  }
  const role = findMemberRole(guild);
  lines.push('', role ? `Member role: ${role}` : 'No "Member" role, so the rules post has no button (that\'s fine).');
  const embed = new EmbedBuilder().setColor(config.color).setTitle('What I\'m using').setDescription(lines.join('\n'));
  return interaction.reply({ embeds: [embed], flags: EPHEMERAL });
}

module.exports = { data, execute };
