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
