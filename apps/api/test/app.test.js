import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

// Provide isolated, non-production credentials before importing the app module.
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
process.env.WEB_ORIGIN = 'http://localhost:5173';

const { app } = await import('../src/app.js');
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('health endpoint is public and reports mock provider mode', async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.provider, 'mock');
  assert.equal(body.persistence, 'supabase');
});

test('versioned API requires a Supabase bearer token', async () => {
  const response = await fetch(`${baseUrl}/api/v1/agents`, {
    headers: { 'X-Tenant-Id': 'narayan-ai-voice-agent' },
  });
  const body = await response.json();
  assert.equal(response.status, 401);
  assert.equal(body.success, false);
  assert.equal(body.error, 'Missing Supabase access token.');
});

test('CORS rejects an origin outside the configured allowlist', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'https://untrusted.example' },
  });
  const body = await response.json();
  assert.equal(response.status, 403);
  assert.equal(body.success, false);
  assert.equal(body.error, 'Internal server error.');
});
