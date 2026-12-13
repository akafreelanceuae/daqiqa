// Telegram bot webhook. User taps "Continue with Telegram" on the site, which
// opens t.me/<bot>?start=login_<nonce>. Pressing Start lands here; we reply
// with a 6-digit code (5 min, single use) and store only its hash.
// No phone number is ever asked for — the bot already knows who pressed Start.
import { createHash, randomInt } from 'node:crypto';
import { rest, tgConfigured } from './_tguser.js';

export const webhookSecret = () =>
  createHash('sha256').update(process.env.TELEGRAM_BOT_TOKEN || '').digest('hex').slice(0, 32);
export const codeHash = (nonce, code) =>
  createHash('sha256').update(`${nonce}:${code}:${process.env.TELEGRAM_BOT_TOKEN}`).digest('hex');

async function send(chatId, text) {
  await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  }).catch(() => {});
}

export async function POST(req) {
  if (!tgConfigured()) return Response.json({ ok: true });
  if (req.headers.get('x-telegram-bot-api-secret-token') !== webhookSecret())
    return Response.json({ error: 'bad secret' }, { status: 401 });
  let up; try { up = await req.json(); } catch { return Response.json({ ok: true }); }
  const msg = up.message;
  if (!msg || !msg.from || !msg.text) return Response.json({ ok: true });
  const m = msg.text.match(/^\/start(?:\s+login_([A-Za-z0-9_-]{16,40}))?\s*$/);
  if (!m) return Response.json({ ok: true });
  if (!m[1]) {
    await send(msg.chat.id,
      'Salom! Bu Daqiqa boti. Kirish uchun saytda "Telegram bilan davom etish" tugmasini bosing.\n' +
      'Hi! This is the Daqiqa bot. To log in, tap "Continue with Telegram" on the website.');
    return Response.json({ ok: true });
  }
  const nonce = m[1];
  const code = String(randomInt(0, 1000000)).padStart(6, '0');
  const row = {
    nonce, code_hash: codeHash(nonce, code),
    telegram_id: String(msg.from.id),
    first_name: msg.from.first_name || null, last_name: msg.from.last_name || null,
    username: msg.from.username || null,
    expires_at: new Date(Date.now() + 5 * 60000).toISOString(),
    attempts: 0, used: false,
  };
  const r = await rest('/login_codes?on_conflict=nonce', {
    method: 'POST',
    headers: { prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify(row),
  }).catch(() => null);
  if (!r || !r.ok) {
    await send(msg.chat.id, 'Xatolik yuz berdi. Saytga qaytib, qayta urinib ko\'ring.\nSomething went wrong. Go back to the site and try again.');
    return Response.json({ ok: true });
  }
  await send(msg.chat.id,
    `Daqiqa kirish kodi: ${code}\n` +
    'Kod 5 daqiqa amal qiladi. Hech kimga aytmang — Daqiqa jamoasi ham so\'ramaydi.\n\n' +
    `Your Daqiqa login code: ${code}\nValid for 5 minutes. Never share it — the Daqiqa team will never ask.`);
  return Response.json({ ok: true });
}
