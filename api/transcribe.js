import { rateLimit } from './_ratelimit.js';
// POST /api/transcribe  (16 kHz WAV body)  ->  {text}
// Gemini first (one key does everything); Groq Whisper as optional backup.
const PROMPT = 'Transcribe this English speech verbatim. Keep filler words such as um, uh, like, you know. Output only the transcript text, nothing else. If there is no clear human speech, output exactly: NO_SPEECH';

async function gemini(key, buf) {
  const model = process.env.GEMINI_STT_MODEL || process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(40000),
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [
      { inline_data: { mime_type: 'audio/wav', data: Buffer.from(buf).toString('base64') } },
      { text: PROMPT }] }], generationConfig: { temperature: 0 } })
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const j = await r.json();
  const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  return /^NO_SPEECH\.?$/i.test(t) ? '' : t;
}

async function groq(key, buf) {
  const fd = new FormData();
  fd.append('file', new Blob([buf], { type: 'audio/wav' }), 'take.wav');
  fd.append('model', process.env.GROQ_STT_MODEL || 'whisper-large-v3-turbo');
  fd.append('language', 'en');
  fd.append('prompt', 'Umm, so, uh, I think, like, you know, basically this is my take.');
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST', headers: { authorization: `Bearer ${key}` }, body: fd, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`groq ${r.status}`);
  return ((await r.json()).text || '').trim();
}

export async function POST(req) {
  const rl = rateLimit(req, { perIpDay: +(process.env.STT_PER_IP_DAY || 15), globalDayCap: +(process.env.STT_GLOBAL_DAY || 300), perIpMinute: 4 });
  if (rl) return rl;
  const buf = await req.arrayBuffer();
  if (buf.byteLength < 2000) return Response.json({ error: 'empty audio' }, { status: 400 });
  if (buf.byteLength > 4_400_000) return Response.json({ error: 'audio too large' }, { status: 413 });
  const tries = [[process.env.GEMINI_API_KEY, gemini], [process.env.GROQ_API_KEY, groq]].filter(([k]) => k);
  if (!tries.length) return Response.json({ error: 'GEMINI_API_KEY not set' }, { status: 501 });
  const errors = [];
  for (const [key, fn] of tries) {
    try { const text = await fn(key, buf); if (text) return Response.json({ text }); }
    catch (e) { errors.push(e.message); }
  }
  return Response.json({ error: errors.join('; ') }, { status: 502 });
}
