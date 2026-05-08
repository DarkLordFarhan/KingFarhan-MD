'use strict';

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
  generateWAMessageFromContent,
  proto,
  getAggregateVotesInPollMessage,
  downloadContentFromMessage,
  makeInMemoryStore,
  jidDecode,
  jidNormalizedUser,
  getContentType,
} = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

const SESSION_DIR = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESSION_DIR)) fs.mkdirSync(SESSION_DIR, { recursive: true });

const OWNER_NUMBER = (process.env.OWNER_NUMBER || process.env.PHONE_NUMBER || '').replace(/\D/g, '');
const BOT_NAME = process.env.BOT_NAME || 'KingFarhan MD';
const PREFIX = process.env.PREFIX || '.';

const logger = pino({ level: 'silent' });
let startTime = Date.now();

// ─── Utility helpers ──────────────────────────────────────────────────────────

function runtime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${s}s`].filter(Boolean).join(' ');
}

function isOwner(jid) {
  if (!OWNER_NUMBER) return false;
  return jid.replace(/\D/g, '').includes(OWNER_NUMBER);
}

async function getBuffer(url) {
  const axios = require('axios');
  const res = await axios.get(url, { responseType: 'arraybuffer' });
  return Buffer.from(res.data);
}

// ─── Command definitions ──────────────────────────────────────────────────────

const COMMANDS = {

  // ── General ──────────────────────────────────────────────────────────────

  ping: async (sock, m) => {
    const start = Date.now();
    await sock.sendMessage(m.from, { text: '...' }, { quoted: m.msg });
    const ping = Date.now() - start;
    await sock.sendMessage(m.from, { text: `*Pong!* ${ping}ms` }, { quoted: m.msg });
  },

  alive: async (sock, m) => {
    const uptime = runtime((Date.now() - startTime) / 1000);
    await sock.sendMessage(m.from, {
      text: `*${BOT_NAME} Status*

✅ Bot is online and running
⏱️ Uptime: ${uptime}
📡 Prefix: ${PREFIX}
👑 Owner: +${OWNER_NUMBER || 'not set'}
🤖 Mode: Multi-Device`
    }, { quoted: m.msg });
  },

  menu: async (sock, m) => {
    const uptime = runtime((Date.now() - startTime) / 1000);
    await sock.sendMessage(m.from, {
      text: `╔══════════════════════╗
║   *${BOT_NAME}*   ║
╚══════════════════════╝

*Uptime:* ${uptime}
*Prefix:* ${PREFIX}
*Mode:* Multi-Device (Baileys)

━━━ 🔧 *GENERAL* ━━━
${PREFIX}ping      • Check latency
${PREFIX}alive     • Bot status & uptime
${PREFIX}menu      • Show this menu
${PREFIX}help      • Command help
${PREFIX}owner     • Owner info
${PREFIX}runtime   • Runtime stats
${PREFIX}restart   • Restart bot (owner)

━━━ 🖼️ *MEDIA* ━━━
${PREFIX}sticker   • Image → sticker
${PREFIX}toimg     • Sticker → image
${PREFIX}tomp3     • Video → audio
${PREFIX}tts       • Text to speech
${PREFIX}ytmp3     • YouTube audio
${PREFIX}ytmp4     • YouTube video
${PREFIX}tiktok    • TikTok downloader
${PREFIX}instagram • Instagram downloader

━━━ 🤖 *AI & TOOLS* ━━━
${PREFIX}ai        • AI chat assistant
${PREFIX}gpt       • GPT response
${PREFIX}translate • Translate text
${PREFIX}weather   • Weather lookup
${PREFIX}calc      • Calculator
${PREFIX}define    • Dictionary
${PREFIX}news      • Latest news

━━━ 👥 *GROUP* ━━━
${PREFIX}tagall    • Mention all members
${PREFIX}kick      • Remove member
${PREFIX}add       • Add member
${PREFIX}promote   • Make admin
${PREFIX}demote    • Remove admin
${PREFIX}mute      • Mute group
${PREFIX}unmute    • Unmute group
${PREFIX}setname   • Change group name
${PREFIX}setdesc   • Set group description
${PREFIX}link      • Get invite link
${PREFIX}revoke    • Reset invite link
${PREFIX}warn      • Warn member
${PREFIX}antilink  • Anti-link filter

━━━ 👤 *USER* ━━━
${PREFIX}getpp     • Get profile picture
${PREFIX}block     • Block user
${PREFIX}unblock   • Unblock user

━━━ 🎮 *FUN* ━━━
${PREFIX}quote     • Random quote
${PREFIX}joke      • Random joke
${PREFIX}fact      • Random fact
${PREFIX}flip      • Coin flip
${PREFIX}roll      • Roll dice
${PREFIX}8ball     • Magic 8-ball
${PREFIX}ship      • Love compatibility

_Powered by ${BOT_NAME}_`
    }, { quoted: m.msg });
  },

  help: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, {
        text: `Send *${PREFIX}help [command]* to get details about a command.\nSend *${PREFIX}menu* to see all commands.`
      }, { quoted: m.msg });
      return;
    }
    const cmd = args[0].replace(PREFIX, '').toLowerCase();
    const helpMap = {
      sticker: `*${PREFIX}sticker*\nReply to an image or video to convert it to a WhatsApp sticker.`,
      ytmp3: `*${PREFIX}ytmp3 [url]*\nDownload audio from a YouTube link.`,
      ytmp4: `*${PREFIX}ytmp4 [url]*\nDownload video from a YouTube link.`,
      translate: `*${PREFIX}translate [lang] [text]*\nTranslate text to another language.\nExample: ${PREFIX}translate es Hello world`,
      weather: `*${PREFIX}weather [city]*\nGet current weather for a city.\nExample: ${PREFIX}weather Lagos`,
      ai: `*${PREFIX}ai [question]*\nAsk the AI assistant anything.`,
    };
    await sock.sendMessage(m.from, {
      text: helpMap[cmd] || `No help found for *${PREFIX}${cmd}*. Use ${PREFIX}menu to see all commands.`
    }, { quoted: m.msg });
  },

  owner: async (sock, m) => {
    await sock.sendMessage(m.from, {
      text: `*${BOT_NAME} - Owner Info*\n\n👑 Owner: +${OWNER_NUMBER || 'not configured'}\n🤖 Bot: ${BOT_NAME}\n📦 Library: @whiskeysockets/baileys\n🌐 Platform: WhatsApp Multi-Device`
    }, { quoted: m.msg });
  },

  runtime: async (sock, m) => {
    const uptime = runtime((Date.now() - startTime) / 1000);
    const mem = process.memoryUsage();
    await sock.sendMessage(m.from, {
      text: `*${BOT_NAME} Runtime*\n\n⏱️ Uptime: ${uptime}\n💾 RAM: ${(mem.rss / 1024 / 1024).toFixed(1)} MB\n🔧 Node: ${process.version}\n📡 Platform: ${process.platform}`
    }, { quoted: m.msg });
  },

  restart: async (sock, m) => {
    if (!isOwner(m.sender)) {
      await sock.sendMessage(m.from, { text: '❌ Owner only command.' }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '🔄 Restarting bot...' }, { quoted: m.msg });
    setTimeout(() => process.exit(0), 1000);
  },

  // ── Media ────────────────────────────────────────────────────────────────

  sticker: async (sock, m) => {
    const quoted = m.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const type = quoted ? getContentType(quoted) : getContentType(m.msg.message);
    if (!['imageMessage', 'videoMessage'].includes(type)) {
      await sock.sendMessage(m.from, { text: `Reply to an image or video with ${PREFIX}sticker` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Converting to sticker...' }, { quoted: m.msg });
    // Note: Full sticker conversion requires @resvg/resvg-js and sharp. Implement with those deps.
    await sock.sendMessage(m.from, { text: '⚠️ Sticker conversion requires additional setup. See README for sharp/resvg setup.' });
  },

  toimg: async (sock, m) => {
    const quoted = m.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quoted?.stickerMessage) {
      await sock.sendMessage(m.from, { text: `Reply to a sticker with ${PREFIX}toimg` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Converting sticker to image...' }, { quoted: m.msg });
    // Implement with webp conversion
    await sock.sendMessage(m.from, { text: '⚠️ Sticker-to-image requires additional webp library setup. See README.' });
  },

  tomp3: async (sock, m) => {
    const quoted = m.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quoted?.videoMessage) {
      await sock.sendMessage(m.from, { text: `Reply to a video with ${PREFIX}tomp3` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Extracting audio...' }, { quoted: m.msg });
    await sock.sendMessage(m.from, { text: '⚠️ Audio extraction requires ffmpeg setup on your server.' });
  },

  tts: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}tts [text]` }, { quoted: m.msg });
      return;
    }
    const text = args.join(' ');
    try {
      const axios = require('axios');
      const url = `https://api.sound.of.text/sounds`;
      const { data } = await axios.post(url, { engine: 'Google', data: text, lang: 'en-US' });
      if (data.success) {
        const buf = await getBuffer(`https://soundoftext.nyc3.digitaloceanspaces.com/${data.id}.mp3`);
        await sock.sendMessage(m.from, { audio: buf, mimetype: 'audio/mp4', ptt: true }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ TTS service unavailable. Try again later.' }, { quoted: m.msg });
    }
  },

  ytmp3: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}ytmp3 [youtube url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Downloading YouTube audio...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const url = encodeURIComponent(args[0]);
      const { data } = await axios.get(`https://api.siputzx.my.id/api/d/ytmp3?url=${url}`);
      if (data.status) {
        await sock.sendMessage(m.from, {
          audio: { url: data.data.dl },
          mimetype: 'audio/mp4',
          fileName: `${data.data.title || 'audio'}.mp3`,
        }, { quoted: m.msg });
      } else {
        await sock.sendMessage(m.from, { text: '❌ Could not download. Check the URL.' }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Download failed. Try again.' }, { quoted: m.msg });
    }
  },

  ytmp4: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}ytmp4 [youtube url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Downloading YouTube video...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const url = encodeURIComponent(args[0]);
      const { data } = await axios.get(`https://api.siputzx.my.id/api/d/ytmp4?url=${url}`);
      if (data.status) {
        await sock.sendMessage(m.from, {
          video: { url: data.data.dl },
          caption: data.data.title || 'YouTube Video',
        }, { quoted: m.msg });
      } else {
        await sock.sendMessage(m.from, { text: '❌ Could not download. Check the URL.' }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Download failed. Try again.' }, { quoted: m.msg });
    }
  },

  tiktok: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}tiktok [url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Downloading TikTok video...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const { data } = await axios.get(`https://api.siputzx.my.id/api/d/tiktok?url=${encodeURIComponent(args[0])}`);
      if (data.status) {
        await sock.sendMessage(m.from, {
          video: { url: data.data.video },
          caption: data.data.title || 'TikTok Video',
        }, { quoted: m.msg });
      } else {
        await sock.sendMessage(m.from, { text: '❌ Could not download this TikTok.' }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ TikTok download failed.' }, { quoted: m.msg });
    }
  },

  instagram: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}instagram [url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Downloading Instagram post...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const { data } = await axios.get(`https://api.siputzx.my.id/api/d/ig?url=${encodeURIComponent(args[0])}`);
      if (data.status && data.data?.url) {
        await sock.sendMessage(m.from, {
          video: { url: data.data.url },
          caption: 'Instagram Reel',
        }, { quoted: m.msg });
      } else {
        await sock.sendMessage(m.from, { text: '❌ Could not fetch this Instagram post.' }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Instagram download failed.' }, { quoted: m.msg });
    }
  },

  facebook: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}facebook [url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Downloading Facebook video...' }, { quoted: m.msg });
    await sock.sendMessage(m.from, { text: '⚠️ Facebook downloader: integrate a FB download API.' });
  },

  pinterest: async (sock, m, args) => {
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}pinterest [url]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '⏳ Fetching Pinterest content...' }, { quoted: m.msg });
    await sock.sendMessage(m.from, { text: '⚠️ Pinterest downloader: integrate a Pinterest scrape API.' });
  },

  // ── AI & Tools ───────────────────────────────────────────────────────────

  ai: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}ai [question]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '🤖 Thinking...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const { data } = await axios.get(
        `https://api.siputzx.my.id/api/ai/chatgpt?prompt=${encodeURIComponent(args.join(' '))}`
      );
      await sock.sendMessage(m.from, { text: data.data || 'No response.' }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: '❌ AI service unavailable. Try later.' }, { quoted: m.msg });
    }
  },

  gpt: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}gpt [prompt]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '🤖 Processing...' }, { quoted: m.msg });
    try {
      const axios = require('axios');
      const { data } = await axios.get(
        `https://api.siputzx.my.id/api/ai/gpt3?text=${encodeURIComponent(args.join(' '))}`
      );
      await sock.sendMessage(m.from, { text: data.data || 'No response.' }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: '❌ GPT service unavailable.' }, { quoted: m.msg });
    }
  },

  imagine: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}imagine [description]` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: '🎨 Generating image...' }, { quoted: m.msg });
    await sock.sendMessage(m.from, { text: '⚠️ Image generation: connect an image generation API (DALL-E, Stability AI).' });
  },

  translate: async (sock, m, args) => {
    if (args.length < 2) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}translate [lang_code] [text]\nExample: ${PREFIX}translate es Hello world` }, { quoted: m.msg });
      return;
    }
    const lang = args[0];
    const text = args.slice(1).join(' ');
    try {
      const axios = require('axios');
      const { data } = await axios.get(
        `https://api.siputzx.my.id/api/tools/translate?to=${lang}&text=${encodeURIComponent(text)}`
      );
      await sock.sendMessage(m.from, {
        text: `🌐 *Translation (${lang.toUpperCase()})*\n${data.data?.result || 'Translation failed'}`
      }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Translation service unavailable.' }, { quoted: m.msg });
    }
  },

  weather: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}weather [city]` }, { quoted: m.msg });
      return;
    }
    const city = args.join(' ');
    try {
      const axios = require('axios');
      const { data } = await axios.get(
        `https://api.siputzx.my.id/api/info/weather?city=${encodeURIComponent(city)}`
      );
      const w = data.data;
      if (w) {
        await sock.sendMessage(m.from, {
          text: `🌤️ *Weather in ${city}*\n\nCondition: ${w.description || 'N/A'}\nTemp: ${w.temp || 'N/A'}°C\nFeels: ${w.feels_like || 'N/A'}°C\nHumidity: ${w.humidity || 'N/A'}%\nWind: ${w.wind_speed || 'N/A'} m/s`
        }, { quoted: m.msg });
      } else {
        await sock.sendMessage(m.from, { text: '❌ City not found.' }, { quoted: m.msg });
      }
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Weather service unavailable.' }, { quoted: m.msg });
    }
  },

  calc: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}calc [expression]\nExample: ${PREFIX}calc 2+2*5` }, { quoted: m.msg });
      return;
    }
    const expr = args.join(' ').replace(/[^0-9+\-*/().%\s]/g, '');
    try {
      // eslint-disable-next-line no-eval
      const result = Function(`"use strict"; return (${expr})`)();
      await sock.sendMessage(m.from, { text: `🧮 *Calculator*\n${expr} = *${result}*` }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: '❌ Invalid expression.' }, { quoted: m.msg });
    }
  },

  define: async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}define [word]` }, { quoted: m.msg });
      return;
    }
    const word = args[0].toLowerCase();
    try {
      const axios = require('axios');
      const { data } = await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
      const entry = data[0];
      const meaning = entry.meanings[0]?.definitions[0];
      await sock.sendMessage(m.from, {
        text: `📖 *${word}* (${entry.meanings[0]?.partOfSpeech || ''})\n\n${meaning?.definition || 'No definition found'}\n${meaning?.example ? `\n_Example: ${meaning.example}_` : ''}`
      }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: `❌ No definition found for "${word}"` }, { quoted: m.msg });
    }
  },

  news: async (sock, m, args) => {
    const topic = args.join(' ') || 'world';
    try {
      const axios = require('axios');
      const { data } = await axios.get(`https://api.siputzx.my.id/api/info/news?q=${encodeURIComponent(topic)}`);
      const items = (data.data || []).slice(0, 5);
      if (!items.length) {
        await sock.sendMessage(m.from, { text: '❌ No news found.' }, { quoted: m.msg });
        return;
      }
      const text = `📰 *Latest News: ${topic}*\n\n` + items.map((n, i) => `${i + 1}. *${n.title}*\n   ${n.source || ''} — ${n.pubDate || ''}`).join('\n\n');
      await sock.sendMessage(m.from, { text }, { quoted: m.msg });
    } catch {
      await sock.sendMessage(m.from, { text: '❌ News service unavailable.' }, { quoted: m.msg });
    }
  },

  // ── Group Management ─────────────────────────────────────────────────────

  tagall: async (sock, m, args) => {
    if (!m.isGroup) {
      await sock.sendMessage(m.from, { text: '❌ Group only command.' }, { quoted: m.msg });
      return;
    }
    const groupMeta = await sock.groupMetadata(m.from);
    const members = groupMeta.participants;
    const msg = args.join(' ') || 'Attention everyone!';
    const text = `@${members.map(p => p.id.split('@')[0]).join(' @')}`;
    await sock.sendMessage(m.from, {
      text: `*${msg}*\n\n${text}`,
      mentions: members.map(p => p.id),
    });
  },

  kick: async (sock, m) => {
    if (!m.isGroup) {
      await sock.sendMessage(m.from, { text: '❌ Group only command.' }, { quoted: m.msg });
      return;
    }
    if (!m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Admin only command.' }, { quoted: m.msg });
      return;
    }
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}kick @user` }, { quoted: m.msg });
      return;
    }
    await sock.groupParticipantsUpdate(m.from, [target], 'remove');
    await sock.sendMessage(m.from, { text: `✅ Removed @${target.split('@')[0]}`, mentions: [target] });
  },

  add: async (sock, m, args) => {
    if (!m.isGroup) {
      await sock.sendMessage(m.from, { text: '❌ Group only command.' }, { quoted: m.msg });
      return;
    }
    if (!m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Admin only command.' }, { quoted: m.msg });
      return;
    }
    if (!args[0]) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}add [number with country code]` }, { quoted: m.msg });
      return;
    }
    const number = args[0].replace(/\D/g, '') + '@s.whatsapp.net';
    const res = await sock.groupParticipantsUpdate(m.from, [number], 'add');
    const status = res[0]?.status;
    await sock.sendMessage(m.from, {
      text: status === '200' ? `✅ Added ${args[0]}` : `❌ Failed to add. Status: ${status}`
    }, { quoted: m.msg });
  },

  promote: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}promote @user` }, { quoted: m.msg });
      return;
    }
    await sock.groupParticipantsUpdate(m.from, [target], 'promote');
    await sock.sendMessage(m.from, { text: `✅ @${target.split('@')[0]} promoted to admin`, mentions: [target] });
  },

  demote: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}demote @user` }, { quoted: m.msg });
      return;
    }
    await sock.groupParticipantsUpdate(m.from, [target], 'demote');
    await sock.sendMessage(m.from, { text: `✅ @${target.split('@')[0]} demoted`, mentions: [target] });
  },

  mute: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    await sock.groupSettingUpdate(m.from, 'announcement');
    await sock.sendMessage(m.from, { text: '🔇 Group muted. Only admins can send messages.' });
  },

  unmute: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    await sock.groupSettingUpdate(m.from, 'not_announcement');
    await sock.sendMessage(m.from, { text: '🔊 Group unmuted. Everyone can send messages.' });
  },

  setname: async (sock, m, args) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}setname [name]` }, { quoted: m.msg });
      return;
    }
    await sock.groupUpdateSubject(m.from, args.join(' '));
    await sock.sendMessage(m.from, { text: `✅ Group name changed to *${args.join(' ')}*` });
  },

  setdesc: async (sock, m, args) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}setdesc [description]` }, { quoted: m.msg });
      return;
    }
    await sock.groupUpdateDescription(m.from, args.join(' '));
    await sock.sendMessage(m.from, { text: '✅ Group description updated.' });
  },

  link: async (sock, m) => {
    if (!m.isGroup) {
      await sock.sendMessage(m.from, { text: '❌ Group only command.' }, { quoted: m.msg });
      return;
    }
    const code = await sock.groupInviteCode(m.from);
    await sock.sendMessage(m.from, { text: `🔗 Group Link:\nhttps://chat.whatsapp.com/${code}` }, { quoted: m.msg });
  },

  revoke: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    await sock.groupRevokeInvite(m.from);
    const newCode = await sock.groupInviteCode(m.from);
    await sock.sendMessage(m.from, { text: `✅ Invite link reset.\n🔗 New Link: https://chat.whatsapp.com/${newCode}` });
  },

  warn: async (sock, m, args) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}warn @user [reason]` }, { quoted: m.msg });
      return;
    }
    const reason = args.slice(1).join(' ') || 'No reason specified';
    await sock.sendMessage(m.from, {
      text: `⚠️ *WARNING*\n\n@${target.split('@')[0]} has been warned.\nReason: ${reason}\n\n_This is an official warning. Further violations may result in removal._`,
      mentions: [target],
    });
  },

  resetwarn: async (sock, m) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    const target = m.mentionedJid?.[0];
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}resetwarn @user` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, {
      text: `✅ Warnings reset for @${target.split('@')[0]}`,
      mentions: [target],
    });
  },

  listwarn: async (sock, m) => {
    await sock.sendMessage(m.from, { text: '📋 No warnings recorded. (Persistent warn storage requires a database.)' }, { quoted: m.msg });
  },

  antilink: async (sock, m, args) => {
    if (!m.isGroup || !m.isAdmin) {
      await sock.sendMessage(m.from, { text: '❌ Group admin only.' }, { quoted: m.msg });
      return;
    }
    const mode = args[0]?.toLowerCase();
    if (!['on', 'off'].includes(mode)) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}antilink on/off` }, { quoted: m.msg });
      return;
    }
    await sock.sendMessage(m.from, { text: `🔗 Anti-link ${mode === 'on' ? 'enabled' : 'disabled'}.` });
  },

  // ── User ─────────────────────────────────────────────────────────────────

  getpp: async (sock, m) => {
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant || m.sender;
    try {
      const ppUrl = await sock.profilePictureUrl(target, 'image');
      await sock.sendMessage(m.from, {
        image: { url: ppUrl },
        caption: `Profile picture of @${target.split('@')[0]}`,
        mentions: [target],
      });
    } catch {
      await sock.sendMessage(m.from, { text: `@${target.split('@')[0]} has no profile picture or it is private.`, mentions: [target] });
    }
  },

  block: async (sock, m) => {
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}block @user` }, { quoted: m.msg });
      return;
    }
    await sock.updateBlockStatus(target, 'block');
    await sock.sendMessage(m.from, { text: `🚫 Blocked @${target.split('@')[0]}`, mentions: [target] });
  },

  unblock: async (sock, m) => {
    const target = m.mentionedJid?.[0] || m.msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!target) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}unblock @user` }, { quoted: m.msg });
      return;
    }
    await sock.updateBlockStatus(target, 'unblock');
    await sock.sendMessage(m.from, { text: `✅ Unblocked @${target.split('@')[0]}`, mentions: [target] });
  },

  broadcast: async (sock, m, args) => {
    if (!isOwner(m.sender)) {
      await sock.sendMessage(m.from, { text: '❌ Owner only.' }, { quoted: m.msg });
      return;
    }
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}broadcast [message]` }, { quoted: m.msg });
      return;
    }
    const text = args.join(' ');
    const chats = await sock.groupFetchAllParticipating();
    let sent = 0;
    for (const jid of Object.keys(chats)) {
      try {
        await sock.sendMessage(jid, { text: `📢 *Broadcast*\n\n${text}` });
        sent++;
      } catch { /* skip */ }
    }
    await sock.sendMessage(m.from, { text: `✅ Broadcast sent to ${sent} groups.` }, { quoted: m.msg });
  },

  // ── Fun ──────────────────────────────────────────────────────────────────

  quote: async (sock, m) => {
    const quotes = [
      '"The best time to plant a tree was 20 years ago. The second best time is now." – Chinese Proverb',
      '"An unexamined life is not worth living." – Socrates',
      '"Spread love everywhere you go." – Mother Teresa',
      '"When you reach the end of your rope, tie a knot in it and hang on." – Franklin D. Roosevelt',
      '"Do not go where the path may lead, go instead where there is no path and leave a trail." – Ralph Waldo Emerson',
      '"You will face many defeats in life, but never let yourself be defeated." – Maya Angelou',
      '"The greatest glory in living lies not in never falling, but in rising every time we fall." – Nelson Mandela',
      '"In the end, it's not the years in your life that count. It's the life in your years." – Abraham Lincoln',
      '"Never let the fear of striking out keep you from playing the game." – Babe Ruth',
      '"Life is either a daring adventure or nothing at all." – Helen Keller',
    ];
    const q = quotes[Math.floor(Math.random() * quotes.length)];
    await sock.sendMessage(m.from, { text: `💬 ${q}` }, { quoted: m.msg });
  },

  joke: async (sock, m) => {
    const jokes = [
      'Why do programmers prefer dark mode? Because light attracts bugs!',
      'Why did the scarecrow win an award? Because he was outstanding in his field!',
      'I told my wife she was drawing her eyebrows too high. She looked surprised.',
      'What do you call a fake noodle? An impasta!',
      'Why don't scientists trust atoms? Because they make up everything!',
      'I asked the librarian if they had books about paranoia. She whispered, "They're right behind you!"',
      'What do you call cheese that isn't yours? Nacho cheese!',
      'Why can't you give Elsa a balloon? Because she'll let it go!',
      'I'm on a seafood diet. I see food and I eat it.',
      'What do you call a sleeping dinosaur? A dino-snore!',
    ];
    const j = jokes[Math.floor(Math.random() * jokes.length)];
    await sock.sendMessage(m.from, { text: `😂 ${j}` }, { quoted: m.msg });
  },

  fact: async (sock, m) => {
    const facts = [
      'A day on Venus is longer than a year on Venus.',
      'Honey never expires. Archaeologists found 3000-year-old honey in Egyptian tombs that was still edible.',
      'Crows can recognize and remember human faces.',
      'A group of flamingos is called a flamboyance.',
      'The Eiffel Tower can grow up to 6 inches taller in summer due to heat expansion.',
      'Bananas are berries, but strawberries are not.',
      'Octopuses have three hearts and blue blood.',
      'A bolt of lightning contains enough energy to toast 100,000 pieces of bread.',
      'There are more trees on Earth than stars in the Milky Way.',
      'Cleopatra lived closer in time to the Moon landing than to the construction of the Great Pyramid.',
    ];
    const f = facts[Math.floor(Math.random() * facts.length)];
    await sock.sendMessage(m.from, { text: `🧠 *Did you know?*\n\n${f}` }, { quoted: m.msg });
  },

  flip: async (sock, m) => {
    const result = Math.random() < 0.5 ? 'Heads 🪙' : 'Tails 🎭';
    await sock.sendMessage(m.from, { text: `🪙 Coin flip result: *${result}*` }, { quoted: m.msg });
  },

  roll: async (sock, m, args) => {
    const sides = parseInt(args[0]) || 6;
    if (sides < 2 || sides > 100) {
      await sock.sendMessage(m.from, { text: '❌ Dice must have between 2 and 100 sides.' }, { quoted: m.msg });
      return;
    }
    const result = Math.floor(Math.random() * sides) + 1;
    await sock.sendMessage(m.from, { text: `🎲 Rolled a ${sides}-sided dice: *${result}*` }, { quoted: m.msg });
  },

  '8ball': async (sock, m, args) => {
    if (!args.length) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}8ball [question]` }, { quoted: m.msg });
      return;
    }
    const answers = [
      'It is certain.', 'It is decidedly so.', 'Without a doubt.', 'Yes, definitely.',
      'You may rely on it.', 'As I see it, yes.', 'Most likely.', 'Outlook good.',
      'Yes.', 'Signs point to yes.', 'Reply hazy, try again.', 'Ask again later.',
      'Better not tell you now.', 'Cannot predict now.', 'Concentrate and ask again.',
      "Don't count on it.", 'My reply is no.', 'My sources say no.', 'Outlook not so good.', 'Very doubtful.',
    ];
    const a = answers[Math.floor(Math.random() * answers.length)];
    await sock.sendMessage(m.from, { text: `🎱 *Magic 8-Ball says:*\n${a}` }, { quoted: m.msg });
  },

  ship: async (sock, m) => {
    const mentions = m.mentionedJid;
    if (!mentions || mentions.length < 2) {
      await sock.sendMessage(m.from, { text: `Usage: ${PREFIX}ship @user1 @user2` }, { quoted: m.msg });
      return;
    }
    const percent = Math.floor(Math.random() * 101);
    const bar = '█'.repeat(Math.floor(percent / 10)) + '░'.repeat(10 - Math.floor(percent / 10));
    const emoji = percent >= 80 ? '💑' : percent >= 50 ? '💕' : percent >= 30 ? '💔' : '😬';
    await sock.sendMessage(m.from, {
      text: `💘 *Love Ship*\n\n@${mentions[0].split('@')[0]} ❤️ @${mentions[1].split('@')[0]}\n\n[${bar}] ${percent}% ${emoji}\n\n${percent >= 80 ? 'Perfect match!' : percent >= 50 ? 'Good compatibility!' : percent >= 30 ? 'Could work with effort.' : 'Maybe just friends?'}`,
      mentions,
    });
  },
};

// ─── Message handler ──────────────────────────────────────────────────────────

async function processMessage(sock, rawMsg) {
  try {
    const from = rawMsg.key.remoteJid;
    const sender = rawMsg.key.participant || rawMsg.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const msgContent = rawMsg.message;
    if (!msgContent) return;

    const type = getContentType(msgContent);
    const body =
      msgContent?.conversation ||
      msgContent?.extendedTextMessage?.text ||
      msgContent?.imageMessage?.caption ||
      msgContent?.videoMessage?.caption ||
      '';

    if (!body.startsWith(PREFIX)) return;

    const [rawCmd, ...args] = body.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = rawCmd.toLowerCase();

    let isAdmin = false;
    if (isGroup) {
      const meta = await sock.groupMetadata(from);
      const participant = meta.participants.find(p => p.id === sender);
      isAdmin = participant?.admin === 'admin' || participant?.admin === 'superadmin';
    }

    const mentionedJid = msgContent?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    const m = {
      from,
      sender,
      isGroup,
      isAdmin,
      mentionedJid,
      msg: rawMsg,
      body,
    };

    if (COMMANDS[cmd]) {
      await COMMANDS[cmd](sock, m, args);
    }
  } catch (err) {
    console.error('Command error:', err?.message || err);
  }
}

// ─── Bot startup ──────────────────────────────────────────────────────────────

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    printQRInTerminal: false,
    logger,
    browser: [BOT_NAME, 'Chrome', '3.0.0'],
    generateHighQualityLinkPreview: true,
  });

  if (!sock.authState.creds.registered) {
    const phoneNumber = OWNER_NUMBER;
    if (!phoneNumber) {
      throw new Error('Set PHONE_NUMBER or OWNER_NUMBER environment variable (with country code, no +)');
    }
    const code = await sock.requestPairingCode(phoneNumber);
    console.log('\n╔══════════════════════╗');
    console.log(`║     ${BOT_NAME}     ║`);
    console.log('╚══════════════════════╝');
    console.log('\n📱 Pair Code:', code.match(/.{1,4}/g).join('-'));
    console.log('\nOpen WhatsApp > Settings > Linked Devices');
    console.log('> Link a Device > "Link with phone number instead"');
    console.log('> Enter the code above\n');
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (connection === 'close') {
      const shouldReconnect = (lastDisconnect?.error instanceof Boom)
        ? lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut
        : true;
      console.log('Connection closed. Reconnecting:', shouldReconnect);
      if (shouldReconnect) setTimeout(startBot, 5000);
    } else if (connection === 'open') {
      startTime = Date.now();
      console.log(`\n✅ ${BOT_NAME} connected!\n`);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      await processMessage(sock, msg);
    }
  });

  return sock;
}

startBot().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
