// Writes what happens in the server to the logs channel, in the [Label: value] / [Label: value] style.
// Needs: Server Members + Message Content intents (already on), and "View Audit Log" for the "By" part.
const { Events, AuditLogEvent: A, PermissionFlagsBits: P, ChannelType } = require('discord.js');
const logs = require('./logs');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const when = (ts) => `<t:${Math.floor(ts / 1000)}:R>`;
const chan = (c) => (c ? '#' + c.name : 'unknown');

// Who did it, from the audit log (null when I can't see it).
async function audit(guild, type, targetId, ms = 10000) {
  try {
    if (!guild.members.me.permissions.has(P.ViewAuditLog)) return null;
    await sleep(1200);
    const res = await guild.fetchAuditLogs({ type, limit: 8 });
    const now = Date.now();
    return res.entries.find((e) => (!targetId || e.targetId === targetId) && now - e.createdTimestamp < ms) || null;
  } catch (e) {
    return null;
  }
}

function attach(client, guildId) {
  const mine = (guild) => guild && guild.id === guildId;
  const me = () => client.user.id;
  const fromMe = (entry) => entry && entry.executorId === me();
  const isLogs = (c) => c && logs.logChannel(c.guild) && logs.logChannel(c.guild).id === c.id;
  const safe = (fn) => async (...a) => { try { await fn(...a); } catch (e) { console.warn('logger:', e.message); } };

  client.on(Events.GuildMemberAdd, safe(async (m) => {
    if (!mine(m.guild)) return;
    await logs.post(m.guild, {
      emoji: '📥', title: m.user.bot ? 'Bot added' : 'Member joined', kind: 'join',
      fields: [['Member', logs.name(m)], ['Account created', when(m.user.createdTimestamp)], ['Members now', m.guild.memberCount]],
    });
  }));

  client.on(Events.GuildMemberRemove, safe(async (m) => {
    if (!mine(m.guild)) return;
    const k = await audit(m.guild, A.MemberKick, m.id, 6000);
    if (k) {
      if (fromMe(k)) return; // /kick already logged it
      return logs.post(m.guild, {
        emoji: '👢', title: 'Kicked', kind: 'kick',
        fields: [['Member', logs.name(m)], ['By', logs.name(k.executor)], ['Reason', k.reason]],
      });
    }
    const roles = m.roles ? m.roles.cache.filter((r) => r.id !== m.guild.id).map((r) => r.name).join(', ') : '';
    await logs.post(m.guild, {
      emoji: '📤', title: 'Member left', kind: 'leave',
      fields: [['Member', logs.name(m)], ['Joined', m.joinedTimestamp ? when(m.joinedTimestamp) : null], ['Roles', roles]],
    });
  }));

  client.on(Events.GuildBanAdd, safe(async (ban) => {
    if (!mine(ban.guild)) return;
    const e = await audit(ban.guild, A.MemberBanAdd, ban.user.id);
    if (fromMe(e)) return;
    await logs.post(ban.guild, {
      emoji: '🔨', title: 'Banned', kind: 'ban',
      fields: [['Member', logs.name(ban.user)], ['By', e ? logs.name(e.executor) : null], ['Reason', (e && e.reason) || ban.reason], ['Duration', 'Permanent']],
    });
  }));

  client.on(Events.GuildBanRemove, safe(async (ban) => {
    if (!mine(ban.guild)) return;
    const e = await audit(ban.guild, A.MemberBanRemove, ban.user.id);
    await logs.post(ban.guild, {
      emoji: '🕊️', title: 'Unbanned', kind: 'join',
      fields: [['Member', logs.name(ban.user)], ['By', e ? logs.name(e.executor) : null]],
    });
  }));

  client.on(Events.GuildMemberUpdate, safe(async (before, after) => {
    if (!mine(after.guild)) return;
    const who = logs.name(after);
    // timeout / mute
    const was = before.communicationDisabledUntilTimestamp;
    const now = after.communicationDisabledUntilTimestamp;
    if (!before.partial && was !== now) {
      const e = await audit(after.guild, A.MemberUpdate, after.id);
      if (!fromMe(e)) {
        const muted = now && now > Date.now();
        await logs.post(after.guild, {
          emoji: muted ? '🔇' : '🔊', title: muted ? 'Muted' : 'Mute removed', kind: muted ? 'mute' : 'join',
          fields: [['Member', who], ['By', e ? logs.name(e.executor) : null], ['Reason', e && e.reason], ['Until', muted ? `<t:${Math.floor(now / 1000)}:f>` : null]],
        });
      }
    }
    if (before.partial) return;
    // nickname
    if (before.nickname !== after.nickname) {
      await logs.post(after.guild, {
        emoji: '✏️', title: 'Nickname changed', kind: 'edit',
        fields: [['Member', logs.name(after.user)], ['Before', before.nickname || '(none)'], ['After', after.nickname || '(none)']],
      });
    }
    // roles
    if (!logs.isQuiet() && !logs.roleIgnored(after.id)) {
      const added = after.roles.cache.filter((r) => !before.roles.cache.has(r.id));
      const removed = before.roles.cache.filter((r) => !after.roles.cache.has(r.id));
      if (added.size || removed.size) {
        const e = await audit(after.guild, A.MemberRoleUpdate, after.id);
        if (!fromMe(e)) {
          await logs.post(after.guild, {
            emoji: '🏷️', title: 'Roles changed', kind: 'role',
            fields: [
              ['Member', who], ['By', e ? logs.name(e.executor) : null],
              ['Added', added.map((r) => r.name).join(', ')], ['Removed', removed.map((r) => r.name).join(', ')],
            ],
          });
        }
      }
    }
  }));

  client.on(Events.MessageDelete, safe(async (msg) => {
    if (!mine(msg.guild) || (msg.author && msg.author.bot) || isLogs(msg.channel)) return;
    const e = msg.author ? await audit(msg.guild, A.MessageDelete, msg.author.id, 5000) : null;
    if (fromMe(e)) return;
    await logs.post(msg.guild, {
      emoji: '🗑️', title: 'Message deleted', kind: 'delete',
      fields: [
        ['Member', msg.author ? logs.name(msg.member || msg.author) : 'unknown (older message)'],
        ['Channel', chan(msg.channel)],
        ['Deleted by', e ? logs.name(e.executor) : null],
        ['Attachments', msg.attachments && msg.attachments.size ? msg.attachments.size : null],
        ['Message', msg.content || (msg.partial ? '(not cached, I can\'t show the text)' : '')],
      ],
    });
  }));

  client.on(Events.MessageBulkDelete, safe(async (msgs, channel) => {
    if (!mine(channel.guild) || isLogs(channel) || logs.isQuiet()) return;
    await logs.post(channel.guild, {
      emoji: '🧹', title: 'Messages cleared', kind: 'delete',
      fields: [['Channel', chan(channel)], ['Deleted', msgs.size]],
    });
  }));

  client.on(Events.MessageUpdate, safe(async (before, after) => {
    if (!mine(after.guild) || (after.author && after.author.bot) || isLogs(after.channel)) return;
    if (before.content === after.content) return; // embeds loading, pins, etc.
    await logs.post(after.guild, {
      emoji: '✏️', title: 'Message edited', kind: 'edit',
      fields: [
        ['Member', after.author ? logs.name(after.member || after.author) : 'unknown'],
        ['Channel', chan(after.channel)],
        ['Before', before.partial || before.content == null ? '(not cached)' : before.content],
        ['After', after.content],
        ['Link', after.url],
      ],
    });
  }));

  client.on(Events.ChannelCreate, safe(async (c) => {
    if (!mine(c.guild) || logs.isQuiet()) return;
    const e = await audit(c.guild, A.ChannelCreate, c.id);
    if (fromMe(e)) return;
    await logs.post(c.guild, {
      emoji: '➕', title: c.type === ChannelType.GuildCategory ? 'Category created' : 'Channel created', kind: 'channel',
      fields: [['Name', c.name], ['By', e ? logs.name(e.executor) : null]],
    });
  }));

  client.on(Events.ChannelDelete, safe(async (c) => {
    if (!mine(c.guild) || logs.isQuiet()) return;
    const e = await audit(c.guild, A.ChannelDelete, c.id);
    if (fromMe(e)) return;
    await logs.post(c.guild, {
      emoji: '➖', title: c.type === ChannelType.GuildCategory ? 'Category deleted' : 'Channel deleted', kind: 'delete',
      fields: [['Name', c.name], ['By', e ? logs.name(e.executor) : null]],
    });
  }));

  client.on(Events.ChannelUpdate, safe(async (a, b) => {
    if (!mine(b.guild) || logs.isQuiet()) return;
    const ch = [];
    if (a.name !== b.name) ch.push(['Name', `${a.name} → ${b.name}`]);
    if (a.topic !== b.topic) ch.push(['Topic', `${a.topic || '(none)'} → ${b.topic || '(none)'}`]);
    if (a.rateLimitPerUser !== b.rateLimitPerUser) ch.push(['Slowmode', `${a.rateLimitPerUser || 0}s → ${b.rateLimitPerUser || 0}s`]);
    const snap = (c) => JSON.stringify([...c.permissionOverwrites.cache.values()].map((o) => [o.id, String(o.allow.bitfield), String(o.deny.bitfield)]).sort());
    if (snap(a) !== snap(b)) ch.push(['Permissions', 'changed']);
    if (!ch.length) return;
    const e = await audit(b.guild, A.ChannelUpdate, b.id);
    if (fromMe(e)) return;
    await logs.post(b.guild, {
      emoji: '🛠️', title: 'Channel changed', kind: 'channel',
      fields: [['Channel', chan(b)], ['By', e ? logs.name(e.executor) : null], ...ch],
    });
  }));

  client.on(Events.GuildRoleCreate, safe(async (r) => {
    if (!mine(r.guild) || logs.isQuiet()) return;
    const e = await audit(r.guild, A.RoleCreate, r.id);
    if (fromMe(e)) return;
    await logs.post(r.guild, { emoji: '➕', title: 'Role created', kind: 'role', fields: [['Role', r.name], ['By', e ? logs.name(e.executor) : null]] });
  }));
  client.on(Events.GuildRoleDelete, safe(async (r) => {
    if (!mine(r.guild) || logs.isQuiet()) return;
    const e = await audit(r.guild, A.RoleDelete, r.id);
    if (fromMe(e)) return;
    await logs.post(r.guild, { emoji: '➖', title: 'Role deleted', kind: 'delete', fields: [['Role', r.name], ['By', e ? logs.name(e.executor) : null]] });
  }));
  client.on(Events.GuildRoleUpdate, safe(async (a, b) => {
    if (!mine(b.guild) || logs.isQuiet()) return;
    const ch = [];
    if (a.name !== b.name) ch.push(['Name', `${a.name} → ${b.name}`]);
    if (a.hexColor !== b.hexColor) ch.push(['Colour', `${a.hexColor} → ${b.hexColor}`]);
    if (a.permissions.bitfield !== b.permissions.bitfield) {
      const gained = b.permissions.missing(a.permissions);
      const lost = a.permissions.missing(b.permissions);
      if (gained.length) ch.push(['Gained', gained.join(', ')]);
      if (lost.length) ch.push(['Lost', lost.join(', ')]);
    }
    if (!ch.length) return;
    const e = await audit(b.guild, A.RoleUpdate, b.id);
    if (fromMe(e)) return;
    await logs.post(b.guild, { emoji: '🛠️', title: 'Role changed', kind: 'role', fields: [['Role', b.name], ['By', e ? logs.name(e.executor) : null], ...ch] });
  }));

  client.on(Events.VoiceStateUpdate, safe(async (a, b) => {
    if (!mine(b.guild) || (b.member && b.member.user.bot)) return;
    if (a.channelId === b.channelId) return;
    const who = logs.name(b.member);
    if (!a.channelId) {
      return logs.post(b.guild, { emoji: '🎙️', title: 'Joined voice', kind: 'voice', fields: [['Member', who], ['Channel', chan(b.channel)]] });
    }
    if (!b.channelId) {
      return logs.post(b.guild, { emoji: '🎙️', title: 'Left voice', kind: 'voice', fields: [['Member', who], ['Channel', chan(a.channel)]] });
    }
    return logs.post(b.guild, { emoji: '🎙️', title: 'Moved voice', kind: 'voice', fields: [['Member', who], ['From', chan(a.channel)], ['To', chan(b.channel)]] });
  }));

  client.on(Events.InviteCreate, safe(async (i) => {
    if (!mine(i.guild)) return;
    await logs.post(i.guild, {
      emoji: '🔗', title: 'Invite created', kind: 'invite',
      fields: [['By', i.inviter ? logs.name(i.inviter) : null], ['Channel', chan(i.channel)], ['Expires', i.expiresTimestamp ? when(i.expiresTimestamp) : 'never'], ['Max uses', i.maxUses || 'unlimited']],
    });
  }));
  client.on(Events.InviteDelete, safe(async (i) => {
    if (!mine(i.guild)) return;
    await logs.post(i.guild, { emoji: '🔗', title: 'Invite deleted', kind: 'invite', fields: [['Channel', chan(i.channel)], ['Code', i.code]] });
  }));
}

// "[Staff: Moft] / [Command: /ban user:Bob reason:spam] / [Channel: #staff-commands]"
function commandLine(interaction) {
  const opts = (interaction.options.data || []).map((o) => {
    const v = o.user ? o.user.username : o.channel ? '#' + o.channel.name : o.attachment ? o.attachment.name : o.value;
    return `${o.name}:${v}`;
  });
  return `/${interaction.commandName}${opts.length ? ' ' + opts.join(' ') : ''}`;
}

async function logCommand(interaction) {
  await logs.post(interaction.guild, {
    emoji: '🛡️', title: 'Staff command', kind: 'staff',
    fields: [['Staff', logs.name(interaction.member)], ['Command', commandLine(interaction)], ['Channel', chan(interaction.channel)]],
  });
}

module.exports = { attach, logCommand };
