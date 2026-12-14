import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBusinessSystemPrompt, generateAssistantReply, getLLMConfig } from '../src/providers/llm.js';

test('LLM config defaults to an OpenAI-compatible endpoint without exposing a key', () => {
  const config = getLLMConfig({});
  assert.equal(config.baseUrl, 'https://api.openai.com/v1');
  assert.equal(config.model, 'gpt-4o-mini');
  assert.equal(config.apiKey, '');
});

test('business system prompt includes saved business facts and safety fallback', () => {
  const prompt = buildBusinessSystemPrompt({
    agent: { systemPrompt: 'You are Priya.' },
    knowledge: { businessName: 'JOJI KIDS ZONE', products: 'Children clothing', callbackPolicy: 'Offer a callback.' },
  });
  assert.match(prompt, /JOJI KIDS ZONE/);
  assert.match(prompt, /Children clothing/);
  assert.match(prompt, /Offer a callback/);
  assert.match(prompt, /Never invent prices/);
});

test('missing API key fails closed with a clear configuration error', async () => {
  await assert.rejects(
    () => generateAssistantReply({ agent: {}, knowledge: null, messages: [{ role: 'user', content: 'Hello' }], env: {} }),
    (error) => error.code === 'AI_NOT_CONFIGURED' && /OPENAI_API_KEY/.test(error.message),
  );
});

test('provider returns assistant content from compatible chat completions response', async () => {
  let sent;
  const reply = await generateAssistantReply({
    agent: { systemPrompt: 'Be concise.' },
    knowledge: { businessName: 'JOJI KIDS ZONE' },
    messages: [{ role: 'user', content: 'Namaste' }],
    env: { OPENAI_API_KEY: 'test-key', OPENAI_MODEL: 'test-model' },
    fetchImpl: async (url, options) => {
      sent = { url, options, body: JSON.parse(options.body) };
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'Namaste! How can I help?' } }] }) };
    },
  });
  assert.equal(reply, 'Namaste! How can I help?');
  assert.equal(sent.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(sent.options.headers.Authorization, 'Bearer test-key');
  assert.equal(sent.body.model, 'test-model');
  assert.match(sent.body.messages[0].content, /JOJI KIDS ZONE/);
});
