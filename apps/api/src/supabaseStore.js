const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';

const TABLES = Object.freeze({
  agents: 'agents',
  contacts: 'contacts',
  calls: 'calls',
  knowledge: 'knowledge',
});

function assertConfig() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    const error = new Error('Supabase database is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY on the API server.');
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }
}

async function request(table, query = '', options = {}) {
  assertConfig();
  if (!Object.values(TABLES).includes(table)) throw new Error('Unsupported database table.');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query ? `?${query}` : ''}`, {
    method: options.method || 'GET',
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      'Content-Type': 'application/json',
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await response.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!response.ok) {
    const error = new Error(data?.message || data?.details || data?.hint || `Supabase database request failed (${response.status}).`);
    error.status = response.status;
    error.code = data?.code || 'SUPABASE_DATABASE_ERROR';
    throw error;
  }
  return data;
}

export async function listRecords(collection, tenantId) {
  const table = TABLES[collection];
  if (!table) throw new Error('Unsupported collection.');
  const query = new URLSearchParams({ select: '*', tenantId: `eq.${tenantId}`, order: 'createdAt.desc' });
  return (await request(table, query.toString())) || [];
}

export async function getRecord(collection, id, tenantId) {
  const table = TABLES[collection];
  if (!table) throw new Error('Unsupported collection.');
  const query = new URLSearchParams({ select: '*', id: `eq.${id}`, tenantId: `eq.${tenantId}`, limit: '1' });
  return (await request(table, query.toString()))?.[0] || null;
}

export async function insertRecord(collection, record) {
  const table = TABLES[collection];
  if (!table) throw new Error('Unsupported collection.');
  const rows = await request(table, '', { method: 'POST', body: record, prefer: 'return=representation' });
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function updateRecord(collection, id, tenantId, patch) {
  const table = TABLES[collection];
  if (!table) throw new Error('Unsupported collection.');
  const query = new URLSearchParams({ id: `eq.${id}`, tenantId: `eq.${tenantId}` });
  const rows = await request(table, query.toString(), { method: 'PATCH', body: patch, prefer: 'return=representation' });
  return Array.isArray(rows) ? rows[0] || null : rows;
}

export async function upsertKnowledge(record) {
  const rows = await request('knowledge', 'on_conflict=tenantId', {
    method: 'POST',
    body: record,
    prefer: 'resolution=merge-duplicates,return=representation',
  });
  return Array.isArray(rows) ? rows[0] : rows;
}
