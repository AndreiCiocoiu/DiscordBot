// /update  -> opens a box, you write the update, the bot posts it in #updates
// Writing format inside the box:
//   ## 🎳 Bowling        <- a section title
//   - first change       <- a bullet
//   - second change
const {
  SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ActionRowBuilder, PermissionFlagsBits,
} = require('discord.js');
const config = require('../config');
const { updateFooter } = require('../content');
const { isStaff, say, ensureBotAccess, NO_ACCESS, EPHEMERAL } = require('../util');
const games = require('../games');

const pending = new Map(); // userId -> { ping, preview, image }

const data = new SlashCommandBuilder()
  .setName('update')
  .setDescription('Post a game update in that game\'s updates channel')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption((o) => o.setName('game').setDescription('Which game').setRequired(true)
    .addChoices(...games.list().map((g) => ({ name: g.name, value: g.id }))))
  .addBooleanOption((o) => o.setName('ping').setDescription('Ping that game\'s players (default yes)'))
  .addBooleanOption((o) => o.setName('preview').setDescription('Only show it to me, do not post'))
  .addAttachmentOption((o) => o.setName('image').setDescription('Optional picture under the update'));

async function execute(interaction) {
  if (!isStaff(interaction.member)) return say(interaction, 'Only mods can post updates.');
  pending.set(interaction.user.id, {
    game: interaction.options.getString('game') || 'egg',
    ping: interaction.options.getBoolean('ping') !== false,
    preview: interaction.options.getBoolean('preview') === true,
    image: interaction.options.getAttachment('image')?.url || null,
  });

  const g = games.get(interaction.options.getString('game')) || games.get('egg');
  const modal = new ModalBuilder().setCustomId('update:submit').setTitle(`New ${g.name} update`);
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('title').setLabel('Title').setStyle(TextInputStyle.Short)
        .setPlaceholder('Update v186').setMaxLength(100).setRequired(true),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('body').setLabel('What changed').setStyle(TextInputStyle.Paragraph)
        .setPlaceholder('## 🎳 Bowling\n- first change\n- second change\n\n## 🥚 Eggs\n- ...')
        .setMaxLength(4000).setRequired(true),
    ),
  );
  return interaction.showModal(modal);
}

// turns the typed text into discord markdown
function format(body) {
  const out = [];
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) { out.push(''); continue; }
    if (line.startsWith('#')) {
      out.push('', '## ' + line.replace(/^#+\s*/, ''));
    } else if (/^[-*•]\s*/.test(line)) {
      out.push('- ' + line.replace(/^[-*•]\s*/, ''));
    } else {
      out.push(line);
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// embeds hold 4096 characters, so long updates are cut at section titles
function chunks(text, limit) {
  if (text.length <= limit) return [text];
  const parts = text.split(/\n(?=## )/);
  const out = [];
  let cur = '';
  for (const p of parts) {
    if (cur && (cur + '\n' + p).length > limit) { out.push(cur); cur = p; }
    else cur = cur ? cur + '\n' + p : p;
  }
  if (cur) out.push(cur);
  return out;
}

async function submit(interaction) {
  const opts = pending.get(interaction.user.id) || { game: 'egg', ping: true, preview: false, image: null };
  const game = games.get(opts.game) || games.get('egg');
  pending.delete(interaction.user.id);

  const title = interaction.fields.getTextInputValue('title').trim();
  const body = format(interaction.fields.getTextInputValue('body'));
  const pieces = chunks(body, 3500);
  pieces[pieces.length - 1] += updateFooter;

  const embeds = pieces.map((text, i) => {
    const e = new EmbedBuilder().setColor(game.color).setDescription(text);
    if (i === 0) e.setTitle(`${game.emoji} ${title}`).setAuthor({ name: game.full, url: game.gameUrl });
    if (i === pieces.length - 1 && opts.image) e.setImage(opts.image);
    return e;
  });

  if (opts.preview) {
    return interaction.reply({ content: 'Preview (not posted):', embeds: embeds.slice(0, 10), flags: EPHEMERAL });
  }

  const channel = games.channel(interaction.guild, game, 'updates');
  if (!channel) return say(interaction, `I can't find the ${game.name} updates channel. Run /studio or /check.`);

  if (!(await ensureBotAccess(channel))) return say(interaction, NO_ACCESS);

  // ping the game's own players (its role); without a game role yet, fall back to @everyone
  const role = games.role(interaction.guild, game);
  const msg = await channel.send({
    content: opts.ping ? (role ? `${role}` : '@everyone') : undefined,
    embeds: embeds.slice(0, 10),
    allowedMentions: opts.ping ? (role ? { roles: [role.id] } : { parse: ['everyone'] }) : { parse: [] },
  });
  for (const emoji of ['✅', '👍', '👎']) await msg.react(emoji).catch(() => {});
  return interaction.reply({ content: `Posted: ${msg.url}`, flags: EPHEMERAL });
}

module.exports = { data, execute, modals: { 'update:submit': submit }, format };
