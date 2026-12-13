// GET /api/config -> public client config (anon key is public by design; RLS protects data).
// Returns {configured:false} until the owner adds env vars in Vercel, so the
// site runs in pure guest mode with no dead login buttons.
export function GET() {
  const url = process.env.SUPABASE_URL || '';
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  const telegramBot = process.env.TELEGRAM_BOT_USERNAME || '';
  return Response.json(
    { configured: !!(url && anonKey), supabaseUrl: url, supabaseAnonKey: anonKey, telegramBot },
    { headers: { 'cache-control': 'public, max-age=300' } }
  );
}
