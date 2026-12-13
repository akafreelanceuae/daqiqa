// POST /api/telegram-auth  {id, first_name, username, photo_url, auth_date, hash}
// Verifies Telegram Login Widget data (HMAC with the bot token), then mints a
// Supabase session via the Admin API magic-link token. The client exchanges
// token_hash with supabase.auth.verifyOtp. Service-role key never leaves server.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { rateLimit } from './_ratelimit.js';

const admin = (path, body) => fetch(`${process.env.SUPABASE_URL}/auth/v1${path}`, {
  method: 'POST',
  headers: {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify(body),
});

export async function POST(req) {
  const rl = rateLimit(req, { perIpDay: 30, globalDayCap: 5000, perIpMinute: 5 });
  if (rl) return rl;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return Response.json({ error: 'Telegram login not configured' }, { status: 501 });

  let u; try { u = await req.json(); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  if (!u || !u.id || !u.hash || !u.auth_date) return Response.json({ error: 'bad payload' }, { status: 400 });
  if (Math.abs(Date.now() / 1000 - +u.auth_date) > 86400)
    return Response.json({ error: 'stale login' }, { status: 401 });

  const check = Object.keys(u).filter(k => k !== 'hash' && u[k] != null)
    .sort().map(k => `${k}=${u[k]}`).join('\n');
  const secret = createHash('sha256').update(token).digest();
  const mine = createHmac('sha256', secret).update(check).digest('hex');
  const a = Buffer.from(mine), b = Buffer.from(String(u.hash));
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return Response.json({ error: 'bad hash' }, { status: 401 });

  // Synthetic, non-deliverable email = stable identity for this Telegram user.
  const email = `tg${u.id}@telegram.daqiqa.invalid`;
  const meta = { provider: 'telegram', telegram_id: String(u.id),
    full_name: [u.first_name, u.last_name].filter(Boolean).join(' '),
    username: u.username || null, avatar_url: u.photo_url || null };
  // Create if new; "already registered" is fine, we mint a link either way.
  await admin('/admin/users', { email, email_confirm: true, user_metadata: meta }).catch(() => {});
  const r = await admin('/admin/generate_link', { type: 'magiclink', email });
  const j = await r.json().catch(() => ({}));
  const tokenHash = j.properties?.hashed_token || j.hashed_token;
  if (!r.ok || !tokenHash) return Response.json({ error: 'session failed' }, { status: 502 });
  return Response.json({ token_hash: tokenHash });
}
