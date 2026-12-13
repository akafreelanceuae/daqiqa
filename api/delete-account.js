// POST /api/delete-account  Authorization: Bearer <supabase access token>
// Verifies the caller's token with Supabase, then deletes that user (progress
// row cascades). A user can only ever delete themselves.
export async function POST(req) {
  const url = process.env.SUPABASE_URL, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !svc) return Response.json({ error: 'not configured' }, { status: 501 });
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!jwt) return Response.json({ error: 'no token' }, { status: 401 });
  const me = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: svc, authorization: `Bearer ${jwt}` },
  });
  if (!me.ok) return Response.json({ error: 'bad token' }, { status: 401 });
  const user = await me.json();
  const del = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'DELETE', headers: { apikey: svc, authorization: `Bearer ${svc}` },
  });
  if (!del.ok) return Response.json({ error: 'delete failed' }, { status: 502 });
  return Response.json({ ok: true });
}
