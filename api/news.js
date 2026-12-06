// GET /api/news?d=YYYY-MM-DD  ->  {items:[{t,h,s,u}], feeds}
// Real headlines from free RSS feeds (no Google Search quota needed).
// Gemini only rewrites real headlines into speaking angles; it never adds stories.
// The CDN caches each date for 6h, so the whole app makes about 4 Gemini calls a day.
const FEEDS = [
  ['Kun.uz', 'https://kun.uz/en/news/rss'],
  ['Gazeta.uz', 'https://www.gazeta.uz/en/rss/'],
  ['Daryo', 'https://daryo.uz/en/feed/'],
  ['BBC Technology', 'https://feeds.bbci.co.uk/news/technology/rss.xml'],
  ['BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  ['BBC Asia', 'https://feeds.bbci.co.uk/news/world/asia/rss.xml'],
  ['TechCrunch', 'https://techcrunch.com/feed/'],
];
const SKIP = /\b(kill|killed|dead|death|murder|rape|shooting|stabb|terror|bomb|war|massacre|suicide|abuse|porn|crash victims|military|army|missile|weapons?|troops)\b/i;

const decode = s => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;|&#8217;|&rsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&hellip;|&#8230;/g, '…').replace(/&mdash;|&#8212;/g, '—').replace(/&ndash;|&#8211;/g, '–')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? m[1] : ''; };

async function readFeed([source, url]) {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000), headers: { 'user-agent': 'DaqiqaBot/1.0 (+news topics)' } });
  if (!r.ok) throw new Error(`${source} ${r.status}`);
  const xml = await r.text();
  const cutoff = Date.now() - 72 * 3600e3;
  return xml.split(/<item[\s>]/i).slice(1).map(x => {
    const link = decode(tag(x, 'link')) || (x.match(/<link[^>]+href="([^"]+)"/i) || [])[1] || '';
    const date = Date.parse(decode(tag(x, 'pubDate')) || decode(tag(x, 'dc:date')));
    return { source, title: decode(tag(x, 'title')), desc: decode(tag(x, 'description')).slice(0, 150), link, date };
  }).filter(i => i.title && /^https:\/\//.test(i.link) && !SKIP.test(i.title + ' ' + i.desc) && (!i.date || i.date > cutoff)).slice(0, 5);
}

async function rewrite(key, list) {
  const lines = list.map((x, i) => `${i}. [${x.source}] ${x.title} — ${x.desc}`).join('\n');
  const prompt = `These are real news headlines from today (id. [source] headline — summary):\n${lines}\n\nPick the 6 that young people in Uzbekistan would most want to discuss in a one-minute English video (prefer Uzbekistan/Central Asia, technology, money, education; skip partisan politics and tragedy). For each give "i" (the id), "t": a speaking angle phrased as a question or opinion prompt (max 14 words), "h": one sentence saying what happened, using ONLY facts in that headline and summary (max 28 words). Reply ONLY with a JSON array.`;
  // Lite first: fast and plenty for rewriting headlines
  for (const model of ['gemini-flash-lite-latest', process.env.GEMINI_MODEL || 'gemini-flash-latest']) {
    let r;
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(14000),
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.6, responseMimeType: 'application/json' } })
    }); } catch { continue; } // timeout: try the other model
    if (!r.ok) continue;
    try {
    const text = ((await r.json()).candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    const m = text.match(/\[[\s\S]*\]/);
    const arr = JSON.parse(m ? m[0] : '[]');
    const out = arr.filter(a => list[a?.i]).map(a => ({ t: String(a.t || list[a.i].title).slice(0, 160), h: String(a.h || '').slice(0, 220), s: list[a.i].source, u: list[a.i].link }));
    if (out.length) return out;
    } catch { /* bad JSON: try next model */ }
  }
  return null;
}

export async function GET() {
  const settled = await Promise.allSettled(FEEDS.map(readFeed));
  const ok = [], failed = [];
  settled.forEach((s, i) => s.status === 'fulfilled' && s.value.length ? ok.push(s.value) : failed.push(FEEDS[i][0]));
  // Interleave sources so one outlet doesn't dominate
  const list = [];
  for (let k = 0; k < 5; k++) ok.forEach(f => f[k] && list.push(f[k]));
  const head = { 'cache-control': 'public, s-maxage=21600, stale-while-revalidate=3600' };
  if (!list.length) return Response.json({ error: 'no feeds reachable', failed }, { status: 502, headers: { 'cache-control': 'public, s-maxage=1800' } });

  let items = null;
  if (process.env.GEMINI_API_KEY) { try { items = await rewrite(process.env.GEMINI_API_KEY, list.slice(0, 18)); } catch { items = null; } }
  // If AI is unavailable, serve the real headlines as they are
  if (!items) items = list.slice(0, 8).map(x => ({ t: x.title.slice(0, 160), h: x.desc.slice(0, 200), s: x.source, u: x.link }));
  return Response.json({ items, feeds: ok.map(f => f[0].source), failed }, { headers: head });
}
