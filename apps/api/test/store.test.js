import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narayan-store-test-'));
process.env.DATA_FILE = path.join(tempDir, 'db.json');
process.env.DATA_STORE = 'local';
const store = await import('../src/store.js');

test('local repository scopes records by tenant and supports create/update/read', async () => {
  const record = { id: 'agent_test', tenantId: 'tenant_one', name: 'Test Agent' };
  await store.insert('agents', record);
  assert.deepEqual(await store.read('agents', 'tenant_one'), [record]);
  assert.deepEqual(await store.read('agents', 'tenant_two'), []);
  const updated = { ...record, name: 'Updated Agent' };
  await store.upsert('agents', updated);
  assert.deepEqual(await store.read('agents', 'tenant_one'), [updated]);
});

test('repository rejects unsupported collections and malformed tenant IDs', async () => {
  await assert.rejects(() => store.read('users', 'tenant_one'), /Unsupported tenant collection/);
  await assert.rejects(() => store.read('agents', '../other'), /valid tenant ID/);
});
