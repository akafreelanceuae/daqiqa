// GET /api/news?d=YYYY-MM-DD  ->  {items:[{t,h,s,u}]}
// Real stories found by Gemini with Google Search. The CDN caches each date for 12h,
// so the whole app spends about one search call per day.
export async function GET(req) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: 'GEMINI_API_KEY not set' }, { status: 501 });
  const d = (new URL(req.url).searchParams.get('d') || '').replace(/[^0-9-]/g, '').slice(0, 10);
  const model = process.env.GEMINI_NEWS_MODEL || 'gemini-flash-lite-latest';
  const prompt = `Today is ${d}. Use Google Search to find 6 real news stories from the last 48 hours that young people in Uzbekistan would want to discuss in a one-minute English video. Mix: Uzbekistan or Central Asia, technology and AI, business and money, education or careers, and one positive story. Skip graphic violence, crime details and partisan politics. For each story give "t": a speaking topic phrased as a question or angle (max 14 words), "h": one factual sentence on what happened (max 30 words), "s": the publisher's name. Reply with ONLY a JSON array.`;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(40000),
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }] })
    });
    if (!r.ok) return Response.json({ error: `gemini ${r.status}` }, { status: r.status === 429 ? 429 : 502 });
    const j = await r.json();
    const cand = j.candidates?.[0] || {};
    const text = (cand.content?.parts || []).map(p => p.text || '').join('').replace(/```(?:json)?/g, '');
    const m = text.match(/\[[\s\S]*\]/);
    const raw = JSON.parse(m ? m[0] : '[]');
    const chunks = (cand.groundingMetadata?.groundingChunks || []).map(c => c.web).filter(Boolean);
    if (!chunks.length) return Response.json({ error: 'no search results' }, { status: 502 }); // never serve unsearched "news"
    const items = raw.filter(x => x && x.t).slice(0, 8).map(x => {
      const s = String(x.s || '').toLowerCase();
      const hit = s && chunks.find(c => { const tt = String(c.title || '').toLowerCase(); return tt && (tt.includes(s) || s.includes(tt.replace(/^www\./, '').split('.')[0])); });
      return { t: x.t, h: x.h || '', s: x.s || '', u: hit && /^https:\/\//.test(hit.uri) ? hit.uri : undefined };
    });
    return Response.json({ items }, { headers: { 'cache-control': 'public, s-maxage=43200, stale-while-revalidate=3600' } });
  } catch (e) {
    return Response.json({ error: String(e.message || e) }, { status: 502 });
  }
}
