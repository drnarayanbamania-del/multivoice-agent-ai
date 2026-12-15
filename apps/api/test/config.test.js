import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config/env.js';

const valid = {
  SUPABASE_URL: 'https://example.supabase.co/',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  SUPABASE_SECRET_KEY: 'sb_secret_test',
};

test('loads server config and normalizes Supabase URL', () => {
  const config = loadConfig(valid);
  assert.equal(config.supabaseUrl, 'https://example.supabase.co');
  assert.equal(config.port, 3000);
  assert.equal(config.host, '0.0.0.0');
  assert.ok(config.webOrigins.includes('http://localhost:5173'));
});

test('rejects missing server secrets', () => {
  assert.throws(() => loadConfig({}), { code: 'CONFIG_INVALID' });
});

test('rejects publishable key in server secret slot', () => {
  assert.throws(
    () => loadConfig({ ...valid, SUPABASE_SECRET_KEY: 'sb_publishable_wrong' }),
    { code: 'CONFIG_INVALID' },
  );
});

test('rejects malformed Supabase URL', () => {
  assert.throws(
    () => loadConfig({ ...valid, SUPABASE_URL: 'not-a-url' }),
    { code: 'CONFIG_INVALID' },
  );
});
