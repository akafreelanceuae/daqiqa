// Best-effort rate limiting for the shared AI key.
// Counts live in this serverless instance's memory: they reset on cold start and
// are not shared between instances, so this blunts abuse and runaway loops —
// it is NOT a hard quota. The hard protection is the paid tier + budget alert
// in Google AI Studio / Cloud Billing (see README "Launch gates").
// Tune with env vars: AI_PER_IP_DAY, AI_GLOBAL_DAY, AI_PER_IP_MINUTE.
const buckets = new Map(); // key -> {day, count, minute, minuteCount}
let globalDay = '', globalCount = 0;

const ipOf = req =>
  (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
  req.headers.get('x-real-ip') || 'unknown';

export function rateLimit(req, {
  perIpDay = +(process.env.AI_PER_IP_DAY || 25),
  globalDayCap = +(process.env.AI_GLOBAL_DAY || 600),
  perIpMinute = +(process.env.AI_PER_IP_MINUTE || 6),
} = {}) {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const minute = Math.floor(now.getTime() / 60000);
  if (day !== globalDay) { globalDay = day; globalCount = 0; buckets.clear(); }
  if (globalCount >= globalDayCap)
    return Response.json({ error: 'Daily AI limit reached. Try again tomorrow.' }, { status: 429 });

  const ip = ipOf(req);
  let b = buckets.get(ip);
  if (!b || b.day !== day) { b = { day, count: 0, minute, minuteCount: 0 }; buckets.set(ip, b); }
  if (b.minute !== minute) { b.minute = minute; b.minuteCount = 0; }
  if (b.count >= perIpDay)
    return Response.json({ error: 'You reached today\u2019s free AI limit. Your streak still counts without AI.' }, { status: 429 });
  if (b.minuteCount >= perIpMinute)
    return Response.json({ error: 'Too many AI requests in a minute. Slow down a little.' }, { status: 429 });

  b.count++; b.minuteCount++; globalCount++;
  if (buckets.size > 5000) buckets.clear(); // memory guard
  return null; // allowed
}
