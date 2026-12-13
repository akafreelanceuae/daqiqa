// Shared: mint a Supabase session for a verified Telegram user.
// Synthetic, non-deliverable email = stable identity. Service-role key stays server-side.
export async function mintTelegramSession(u) {
  const admin = (path, body) => fetch(`${process.env.SUPABASE_URL}/auth/v1${path}`, {
    method: 'POST',
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const email = `tg${u.id}@telegram.daqiqa.invalid`;
  const meta = { provider: 'telegram', telegram_id: String(u.id),
    full_name: [u.first_name, u.last_name].filter(Boolean).join(' '),
    username: u.username || null };
  await admin('/admin/users', { email, email_confirm: true, user_metadata: meta }).catch(() => {});
  const r = await admin('/admin/generate_link', { type: 'magiclink', email });
  const j = await r.json().catch(() => ({}));
  const tokenHash = j.properties?.hashed_token || j.hashed_token;
  if (!r.ok || !tokenHash) return null;
  return tokenHash;
}
export const tgConfigured = () =>
  !!(process.env.TELEGRAM_BOT_TOKEN && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const rest = (path, opts = {}) => fetch(`${process.env.SUPABASE_URL}/rest/v1${path}`, {
  ...opts,
  headers: {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
    'content-type': 'application/json',
    ...(opts.headers || {}),
  },
});
