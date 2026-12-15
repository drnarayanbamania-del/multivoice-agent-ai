const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const SESSION_KEY = 'narayan_supabase_session';

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.');
  return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_KEY };
}

async function authRequest(path, body) {
  const { url, key } = config();
  const response = await fetch(url + '/auth/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || 'Supabase authentication failed.');
  return data;
}

export function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  catch { return null; }
}

export function saveSession(session) {
  const next = { ...session, expires_at: Date.now() + Number(session.expires_in || 3600) * 1000 };
  localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  return next;
}

export async function signIn(email, password) {
  return saveSession(await authRequest('token?grant_type=password', { email, password }));
}

export async function refreshSession(refreshToken) {
  return saveSession(await authRequest('token?grant_type=refresh_token', { refresh_token: refreshToken }));
}

export function signOut() {
  const session = getSession();
  if (session?.access_token && SUPABASE_URL && SUPABASE_KEY) {
    fetch(SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/logout', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + session.access_token },
    }).catch(() => {});
  }
  localStorage.removeItem(SESSION_KEY);
}

export async function apiHeaders() {
  let session = getSession();
  if (!session?.access_token) throw new Error('Please sign in to Supabase first.');
  if (session.expires_at && session.expires_at < Date.now() + 60_000) {
    if (!session.refresh_token) throw new Error('Your session expired. Please sign in again.');
    session = await refreshSession(session.refresh_token);
  }
  const tenantId = localStorage.getItem('narayan_tenant_id');
  if (!tenantId) throw new Error('Workspace ID is missing. Sign in again and enter your workspace ID.');
  return { Authorization: 'Bearer ' + session.access_token, 'X-Tenant-Id': tenantId };
}
