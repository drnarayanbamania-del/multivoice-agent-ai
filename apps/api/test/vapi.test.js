import test from 'node:test';
import assert from 'node:assert/strict';
import { VapiVoiceProvider } from '../src/providers/vapi.js';

test('Vapi provider fails closed when private API key is missing', async () => {
  const previous = process.env.VAPI_API_KEY;
  delete process.env.VAPI_API_KEY;
  try {
    await assert.rejects(() => new VapiVoiceProvider().createAgent({ name: 'Test', systemPrompt: 'test' }), {
      code: 'VAPI_NOT_CONFIGURED',
    });
  } finally {
    if (previous === undefined) delete process.env.VAPI_API_KEY;
    else process.env.VAPI_API_KEY = previous;
  }
});

test('Vapi outbound call requires a configured phone number ID', async () => {
  const old = { key: process.env.VAPI_API_KEY, phone: process.env.VAPI_PHONE_NUMBER_ID };
  process.env.VAPI_API_KEY = 'test-private-key';
  delete process.env.VAPI_PHONE_NUMBER_ID;
  try {
    await assert.rejects(() => new VapiVoiceProvider().startCall({
      agent: { externalAgentId: 'assistant_test' },
      contact: { name: 'Test', phone: '+919999999999' },
      direction: 'outbound',
    }), { code: 'VAPI_PHONE_NUMBER_NOT_CONFIGURED' });
  } finally {
    if (old.key === undefined) delete process.env.VAPI_API_KEY; else process.env.VAPI_API_KEY = old.key;
    if (old.phone === undefined) delete process.env.VAPI_PHONE_NUMBER_ID; else process.env.VAPI_PHONE_NUMBER_ID = old.phone;
  }
});
