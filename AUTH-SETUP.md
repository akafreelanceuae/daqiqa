# Turning on login (Telegram + Google) — owner's 15 minutes

The code is already live and gated: until the env vars below exist in Vercel,
the site is pure guest mode and shows no login buttons. Add them, redeploy,
and login appears. Apple is phase 2 (needs Apple Developer Program, $99/yr).

## 1. Supabase (accounts + progress database) — 5 min
1. supabase.com → New project (free). Name: `daqiqa`. Region: closest to Uzbekistan (e.g. Frankfurt / Mumbai).
2. SQL Editor → paste all of `supabase/schema.sql` → Run.
3. Project Settings → API: copy **Project URL**, **anon public** key, **service_role** key.
   The service_role key is a master key: it goes ONLY into Vercel env vars, never into chat/code.

## 2. Google login — 5 min
1. console.cloud.google.com → new project `daqiqa` → APIs & Services → OAuth consent screen:
   External, app name `Daqiqa`, your email. Publish it.
2. Credentials → Create OAuth client ID → Web application.
   Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Providers → Google: enable, paste Client ID + Secret.
4. Supabase → Authentication → URL Configuration:
   Site URL `https://daqiqa-ten.vercel.app`
   Redirect URLs: `https://daqiqa-ten.vercel.app/**` (add your custom domain later, same pattern).

## 3. Telegram login (code-based, no phone number) — 3 min
1. In Telegram open @BotFather → `/newbot` → name `Daqiqa`, username e.g. `daqiqa_app_bot`.
   Copy the **bot token** (secret, Vercel only). No `/setdomain` needed.
2. How it works: site opens `t.me/<bot>?start=login_<nonce>` → user presses
   Start → bot replies with a 6-digit code (5 min, single use, only its hash
   stored in `public.login_codes`) → user types it on the site.
3. After deploying, open `https://daqiqa-ten.vercel.app/api/telegram-setup`
   once to point the bot webhook at the site. Make sure the SQL in
   `supabase/schema.sql` has been run (it creates `progress` + `login_codes`).

## 4. Vercel env vars — 2 min
Project → Settings → Environment Variables (Production), then Redeploy:
- `SUPABASE_URL` = Project URL
- `SUPABASE_ANON_KEY` = anon public key
- `SUPABASE_SERVICE_ROLE_KEY` = service_role key
- `TELEGRAM_BOT_USERNAME` = e.g. `daqiqa_app_bot` (no @)
- `TELEGRAM_BOT_TOKEN` = bot token

## 5. Test (before announcing)
- [ ] Guest: record a take logged out — streak counts, no login wall.
- [ ] "Save your streak" panel appears; log in with Telegram → progress stays.
- [ ] Open on a second phone/browser, log in with Google... note: Telegram and
      Google create SEPARATE accounts (different emails). Progress does not merge
      between providers yet — tell users to pick one and stick to it.
- [ ] Change something, wait 3s, reload other device — synced.
- [ ] Delete account works; local progress remains as guest.

## Phase 2: Apple
Enroll in Apple Developer Program ($99/yr) → App ID + Services ID + .p8 key →
Supabase Authentication → Providers → Apple. No code change needed except
adding the button; ask Muse when ready.
