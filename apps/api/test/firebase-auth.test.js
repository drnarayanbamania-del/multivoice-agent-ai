import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyFirebaseToken } from '../src/middleware/firebaseAuth.js';

function responseRecorder() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('local demo mode supplies a fixed demo identity', async () => {
  const previous = process.env.FIREBASE_AUTH_REQUIRED;
  process.env.FIREBASE_AUTH_REQUIRED = 'false';
  const req = { headers: {} };
  const res = responseRecorder();
  let nextCalled = false;
  await verifyFirebaseToken(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.deepEqual(req.identity, {
    uid: 'local-demo-user', tenantId: 'tenant_demo', role: 'owner', mode: 'local-demo',
  });
  if (previous === undefined) delete process.env.FIREBASE_AUTH_REQUIRED;
  else process.env.FIREBASE_AUTH_REQUIRED = previous;
});

test('Firebase-required mode rejects missing bearer token', async () => {
  const previous = process.env.FIREBASE_AUTH_REQUIRED;
  process.env.FIREBASE_AUTH_REQUIRED = 'true';
  const req = { headers: {} };
  const res = responseRecorder();
  let nextCalled = false;
  await verifyFirebaseToken(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'Missing Firebase ID token');
  if (previous === undefined) delete process.env.FIREBASE_AUTH_REQUIRED;
  else process.env.FIREBASE_AUTH_REQUIRED = previous;
});

test('Firebase-required mode rejects malformed workspace ID before token verification', async () => {
  const previous = process.env.FIREBASE_AUTH_REQUIRED;
  process.env.FIREBASE_AUTH_REQUIRED = 'true';
  const req = { headers: { authorization: 'Bearer test-token', 'x-tenant-id': '../bad' } };
  const res = responseRecorder();
  let nextCalled = false;
  await verifyFirebaseToken(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /workspace header/);
  if (previous === undefined) delete process.env.FIREBASE_AUTH_REQUIRED;
  else process.env.FIREBASE_AUTH_REQUIRED = previous;
});
