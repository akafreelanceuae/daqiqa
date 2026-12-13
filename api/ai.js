// POST /api/ai  {prompt, tier}  ->  {data, provider}
// Tries Gemini first, then optional Groq / OpenRouter backups and falls back on any error or rate limit.
import { rateLimit } from './_ratelimit.js';
const SYS = 'You are the AI inside Daqiqa, a daily one-minute English speaking app. Reply with valid JSON only: no markdown fences, no commentary.';
const T = 25000;

const providers = [
  {
    name: 'gemini', key: () => process.env.GEMINI_API_KEY,
    async call(key, prompt) {
      // Two models = two separate free quotas; each gets one retry if Google is overloaded.
      const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'])];
      let last;
      for (const model of models) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST', signal: AbortSignal.timeout(T),
            headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: SYS }] },
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.8, responseMimeType: 'application/json' } })
          });
          if (r.ok) return (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text).join('');
          last = `gemini ${r.status}`;
          if (r.status !== 503 && r.status !== 429 && r.status !== 500) break;   // other errors: try next model
          if (attempt === 0) await new Promise(res => setTimeout(res, 1200 + Math.random() * 800));
        }
      }
      throw new Error(last);
    }
  },
  {
    name: 'groq', key: () => process.env.GROQ_API_KEY,
    async call(key, prompt) {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(T),
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b', temperature: 0.8,
          messages: [{ role: 'system', content: SYS }, { role: 'user', content: prompt }] })
      });
      if (!r.ok) throw new Error(`groq ${r.status}`);
      return (await r.json()).choices?.[0]?.message?.content;
    }
  },
  {
    name: 'openrouter', key: () => process.env.OPENROUTER_API_KEY,
    async call(key, prompt) {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(T),
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'X-Title': 'Daqiqa' },
        body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'openrouter/free', temperature: 0.8,
          messages: [{ role: 'system', content: SYS }, { role: 'user', content: prompt }] })
      });
      if (!r.ok) throw new Error(`openrouter ${r.status}`);
      return (await r.json()).choices?.[0]?.message?.content;
    }
  }
];

function parse(text) {
  if (!text) throw new Error('empty reply');
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const m = clean.match(/[\[{][\s\S]*[\]}]/);
  return JSON.parse(m ? m[0] : clean);
}

export async function POST(req) {
  const rl = rateLimit(req); if (rl) return rl;
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'bad json' }, { status: 400 }); }
  const prompt = body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 9000)
    return Response.json({ error: 'bad prompt' }, { status: 400 });

  const ready = providers.filter(p => p.key());
  if (!ready.length) return Response.json({ error: 'No API key set. See README.' }, { status: 501 });

  const errors = [];
  let limited = false;
  for (const p of ready) {
    try {
      const data = parse(await p.call(p.key(), prompt));
      return Response.json({ data, provider: p.name });
    } catch (e) { errors.push(String(e.message || e)); if (/ 429/.test(e.message)) limited = true; }
  }
  return Response.json({ error: errors.join('; ') }, { status: limited ? 429 : 502 });
}
