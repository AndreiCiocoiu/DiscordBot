// What the bot has to remember: warnings, the pile on Dad, giveaways, which reports went out.
// It is one small json file (DATA_DIR on a Railway volume, if there is one). Railway throws files away on every
// deploy, so there is also a copy as an attachment in #bot-memory, which only admins and the bot can see.
const fs = require('fs');
const path = require('path');
const { AttachmentBuilder } = require('discord.js');
const { findChannel, ensureBotAccess } = require('./util');

const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'memory.json');
const NAME = 'memory.json';
let data = { savedAt: 0 };
let guild = null;
let timer = null;
let message = null;

function readFile(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

function writeFile() {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (e) { console.warn('memory file:', e.message); }
}

async function backup() {
  clearTimeout(timer);
  timer = null;
  const channel = guild && findChannel(guild, 'memory');
  if (!channel) return;
  try {
    if (!(await ensureBotAccess(channel))) return;
    const files = [new AttachmentBuilder(Buffer.from(JSON.stringify(data)), { name: NAME })];
    const content = 'What the bot remembers. Please leave this message here.';
    if (!message) message = await find(channel);
    if (message) message = await message.edit({ content, files, attachments: [] }).catch(() => null);
    if (!message) message = await channel.send({ content, files });
  } catch (e) { console.warn('memory backup:', e.message); }
}

async function find(channel) {
  const recent = await channel.messages.fetch({ limit: 50 });
  return recent.find((m) => m.author.id === channel.client.user.id && m.attachments.some((a) => a.name === NAME)) || null;
}

// Before anything else is used. The newest of the two copies wins.
async function load(g) {
  guild = g;
  const local = readFile(FILE);
  if (local) data = local;
  const channel = findChannel(g, 'memory');
  if (channel) {
    try {
      message = await find(channel);
      const file = message && message.attachments.find((a) => a.name === NAME);
      if (file) {
        const res = await fetch(file.url);
        if (!res.ok) throw new Error('download ' + res.status);
        const copy = await res.json();
        if ((copy.savedAt || 0) > (data.savedAt || 0)) data = copy;
      }
    } catch (e) { console.warn('memory from discord:', e.message); }
  }
  // warnings used to have a file of their own
  if (!data.warnings) data.warnings = readFile(path.join(DIR, 'warnings.json')) || {};
}

const get = (key, otherwise) => (data[key] === undefined ? otherwise : data[key]);

function set(key, value) {
  data[key] = value;
  data.savedAt = Date.now();
  writeFile();
  if (!timer) timer = setTimeout(backup, 20 * 1000);
}

// Railway stops the old bot before a deploy: write down what is new.
async function close() { if (timer) await backup(); }

module.exports = { load, get, set, close };
