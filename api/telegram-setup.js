// GET /api/telegram-setup — one-time: point the bot's webhook at this site.
// All parameters are fixed server-side, so calling it again is harmless.
import { tgConfigured } from './_tguser.js';
import { webhookSecret } from './telegram-webhook.js';

export async function GET(req) {
  if (!tgConfigured()) return Response.json({ error: 'not configured' }, { status: 501 });
  const origin = new URL(req.url).origin;
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: `${origin}/api/telegram-webhook`,
      secret_token: webhookSecret(),
      allowed_updates: ['message'],
      drop_pending_updates: true,
    }),
  });
  const j = await r.json().catch(() => ({}));
  return Response.json({ ok: !!j.ok, webhook: `${origin}/api/telegram-webhook`, description: j.description || null });
}
