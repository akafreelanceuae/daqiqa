# Daqiqa — deploy with free Google Gemini

On your own site, one free Gemini key powers everything. Claude is not used there.

| Feature | How it works |
|---|---|
| Fresh topics, AI script, take feedback | Gemini (`/api/ai`) |
| Transcript after every take, on any phone | Gemini listens to your recording (`/api/transcribe`) |
| **Live news** in the Trends tab, with source links | Gemini + Google Search, about one call per day (`/api/news`) |
| Camera recording, playback, download | Your browser |

Groq and OpenRouter keys are optional backups. Leave them empty if you don't have them.

## 1. Get your free Gemini key (about 3 minutes)
1. Open https://aistudio.google.com/apikey and sign in with your Google account.
2. If you see an error: your Google account must be **18+ with your age verified** (myaccount.google.com → Personal info → Birthday). Uzbekistan is a supported country. Turn off any VPN while signing up.
3. Click **Create API key** and copy it.

## 2. Deploy on Vercel (free)
1. Create a GitHub account → **New repository** → **uploading an existing file** → drag in everything in this folder (`index.html`, the `api` folder, `package.json`). Commit.
2. Go to https://vercel.com/new → sign in with GitHub → **Import** the repo → Deploy. No build settings are needed.
3. In Vercel, open the project → **Settings → Environment Variables** → add `GEMINI_API_KEY` = your key → Save.
4. Open the **Deployments** tab → **⋯ → Redeploy**. Open your `*.vercel.app` link on your phone → Share → **Add to Home Screen**.

## 3. Check it works
- **Trends tab:** the first card shows a **Live news** tag and a source link.
- **Fresh AI topics:** new topics appear within a few seconds.
- **Record a 20-second take:** after you tap Finish, the transcript fills in by itself.

## Limits to know
- Free Gemini limits are counted per day and reset at midnight Pacific time (11:00 in Tashkent). Your own limits are on the **Rate limits** page in AI Studio. If you hit them, add a Groq key as a backup.
- On the free tier, Google may use your requests to improve its products. That's fine for your own practice. Before other people use the app, move to the paid tier or add a privacy notice.
- Every visitor uses your key. Add sign-in and a daily limit per user before you share the link publicly.
- If a model name stops working, set `GEMINI_MODEL` / `GEMINI_NEWS_MODEL` to a model listed in AI Studio.

## Concept (v2): private first, public when ready

Most speaking apps make you perform. Daqiqa makes you *practise* — privately,
one minute a day, from your own stories — and only share when you choose.
The loop: today's topic → notes (not a script) → 60-second take → honest AI
feedback → a shareable Day card → challenge 3 friends. The card, not an ad,
is the growth engine. Audience: Uzbek (and Russian/Arabic-speaking) learners
who freeze in English — IELTS candidates and future creators in one habit.

## Launch gates — do not share the public link until all are ticked

- [ ] Gemini on the paid tier with a monthly budget alert (the in-app rate
      limits in `api/_ratelimit.js` blunt abuse but reset on cold start;
      they are not a hard quota). Rotate any key ever pasted into a chat.
- [ ] Custom domain connected (a `*.vercel.app` link reads as a side project)
- [ ] Vercel Web Analytics enabled in the dashboard (the script tag is in)
- [ ] 25+ of the creator's own takes recorded; Day 1 vs Day 30 filmed
- [ ] Tested on 3 other phones: Android, older iPhone, Russian/Uzbek UI
- [ ] Telegram group live for bug reports; waitlist gets the link first

Optional env vars: `AI_PER_IP_DAY` (25), `AI_GLOBAL_DAY` (600),
`AI_PER_IP_MINUTE` (6), `STT_PER_IP_DAY` (15), `STT_GLOBAL_DAY` (300).
