import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = 'https://unit-test.supabase.co';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test_only';

const store = await import('../src/supabaseStore.js');

test('tenant-scoped list uses the secret key only as apikey', async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify([{ id: 'agent_1', tenantId: 'tenant-a' }]), { status: 200 });
  };
  try {
    const rows = await store.listRecords('agents', 'tenant-a');
    assert.equal(rows.length, 1);
    assert.match(captured.url, /tenantId=eq\.tenant-a/);
    assert.equal(captured.options.headers.apikey, 'sb_secret_test_only');
    assert.equal('Authorization' in captured.options.headers, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('insert sends a tenant record and returns the created row', async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url: String(url), options };
    return new Response(JSON.stringify([{ id: 'contact_1', tenantId: 'tenant-a' }]), { status: 201 });
  };
  try {
    const record = { id: 'contact_1', tenantId: 'tenant-a', name: 'Test' };
    const result = await store.insertRecord('contacts', record);
    assert.equal(result.id, 'contact_1');
    assert.equal(captured.options.method, 'POST');
    assert.deepEqual(JSON.parse(captured.options.body), record);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('update filters by both record id and tenant id', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return new Response(JSON.stringify([{ id: 'agent_1', tenantId: 'tenant-a', status: 'published' }]), { status: 200 });
  };
  try {
    const result = await store.updateRecord('agents', 'agent_1', 'tenant-a', { status: 'published' });
    assert.equal(result.status, 'published');
    assert.match(capturedUrl, /id=eq\.agent_1/);
    assert.match(capturedUrl, /tenantId=eq\.tenant-a/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unknown collections are rejected before making a request', async () => {
  await assert.rejects(() => store.listRecords('memberships', 'tenant-a'), /Unsupported collection/);
});
