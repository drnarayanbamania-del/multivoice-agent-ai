/** Verify Supabase Auth access tokens and enforce active workspace membership. */
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';

export async function verifySupabaseToken(req, res, next) {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SECRET_KEY) {
    return res.status(503).json({ success: false, error: 'Supabase server configuration is incomplete.' });
  }
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ success: false, error: 'Missing Supabase access token.' });
    const tenantId = String(req.headers['x-tenant-id'] || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId)) {
      return res.status(400).json({ success: false, error: 'A valid X-Tenant-Id workspace header is required.' });
    }
    const userResponse = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: PUBLISHABLE_KEY, Authorization: 'Bearer ' + token },
    });
    if (!userResponse.ok) return res.status(401).json({ success: false, error: 'Invalid or expired Supabase session.' });
    const user = await userResponse.json();
    if (!user?.id) return res.status(401).json({ success: false, error: 'Supabase user identity was not returned.' });
    const query = new URLSearchParams({ select: 'role,status', tenantId: 'eq.' + tenantId, userId: 'eq.' + user.id, status: 'eq.active', limit: '1' });
    const membershipResponse = await fetch(SUPABASE_URL + '/rest/v1/memberships?' + query, { headers: { apikey: SECRET_KEY } });
    if (!membershipResponse.ok) {
      console.error('[auth] Membership lookup failed:', membershipResponse.status);
      return res.status(503).json({ success: false, error: 'Workspace membership lookup failed.' });
    }
    const membership = (await membershipResponse.json())?.[0];
    if (!membership) return res.status(403).json({ success: false, error: 'You are not an active member of this workspace.' });
    req.identity = { uid: user.id, email: user.email, tenantId, role: membership.role, mode: 'supabase' };
    return next();
  } catch (error) {
    console.error('[auth] Supabase verification failed:', error?.message || error);
    return res.status(503).json({ success: false, error: 'Authentication service unavailable.' });
  }
}
