// POST /api/telegram-code {nonce, code} -> {token_hash}
// Verifies the 6-digit code the bot sent. Max 5 attempts, 5 min, single use.
import { timingSafeEqual } from 'node:crypto';
import { rateLimit } from './_ratelimit.js';
import { mintTelegramSession, rest, tgConfigured } from './_tguser.js';
import { codeHash } from './telegram-webhook.js';

export async function POST(req) {
  const rl = rateLimit(req, { perIpDay: 60, globalDayCap: 10000, perIpMinute: 10 });
  if (rl) return rl;
  if (!tgConfigured()) return Response.json({ error: 'not configured' }, { status: 501 });
  let b; try { b = await req.json(); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  const nonce = String(b?.nonce || ''), code = String(b?.code || '').trim();
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(nonce) || !/^\d{6}$/.test(code))
    return Response.json({ error: 'bad code' }, { status: 400 });

  const r = await rest(`/login_codes?nonce=eq.${encodeURIComponent(nonce)}&select=*`).catch(() => null);
  const rows = r && r.ok ? await r.json().catch(() => []) : [];
  const row = rows[0];
  const fail = async (msg) => {
    if (row) await rest(`/login_codes?nonce=eq.${encodeURIComponent(nonce)}`, {
      method: 'PATCH', body: JSON.stringify({ attempts: (row.attempts || 0) + 1 }),
    }).catch(() => {});
    return Response.json({ error: msg }, { status: 401 });
  };
  if (!row || row.used) return fail('expired');
  if (new Date(row.expires_at).getTime() < Date.now()) return fail('expired');
  if ((row.attempts || 0) >= 5) return fail('too many attempts');
  const a = Buffer.from(codeHash(nonce, code)), c = Buffer.from(row.code_hash || '');
  if (a.length !== c.length || !timingSafeEqual(a, c)) return fail('bad code');

  await rest(`/login_codes?nonce=eq.${encodeURIComponent(nonce)}`, {
    method: 'PATCH', body: JSON.stringify({ used: true }),
  }).catch(() => {});
  const tokenHash = await mintTelegramSession({
    id: row.telegram_id, first_name: row.first_name,
    last_name: row.last_name, username: row.username,
  });
  if (!tokenHash) return Response.json({ error: 'session failed' }, { status: 502 });
  return Response.json({ token_hash: tokenHash });
}
