const API_BASE = 'https://api.vapi.ai';

function config(env = process.env) {
  const apiKey = env.VAPI_API_KEY || '';
  const phoneNumberId = env.VAPI_PHONE_NUMBER_ID || '';
  if (!apiKey) {
    const error = new Error('Vapi is not configured. Set VAPI_API_KEY on the API server.');
    error.code = 'VAPI_NOT_CONFIGURED';
    throw error;
  }
  return { apiKey, phoneNumberId, model: env.VAPI_MODEL || 'gpt-4o-mini',
    voiceProvider: env.VAPI_VOICE_PROVIDER || '11labs', voiceId: env.VAPI_VOICE_ID || '',
    webhookUrl: env.VAPI_SERVER_URL || '' };
}

async function vapiRequest(path, options = {}, env = process.env, fetchImpl = fetch) {
  const cfg = config(env);
  const response = await fetchImpl(`${API_BASE}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 300) }; }
  if (!response.ok) {
    const error = new Error(data?.message || data?.error || `Vapi request failed (${response.status}).`);
    error.status = response.status >= 500 ? 502 : 502;
    error.code = 'VAPI_REQUEST_FAILED';
    throw error;
  }
  return data;
}

export class VapiVoiceProvider {
  async createAgent(agent) {
    const cfg = config();
    if (!cfg.voiceId) {
      const error = new Error('Set VAPI_VOICE_ID to a voice ID supported by your Vapi voice provider.');
      error.code = 'VAPI_VOICE_NOT_CONFIGURED';
      throw error;
    }
    const assistant = await vapiRequest('/assistant', {
      method: 'POST',
      body: JSON.stringify({
        name: agent.name,
        model: { provider: 'openai', model: cfg.model,
          messages: [{ role: 'system', content: agent.systemPrompt || 'You are a helpful business assistant.' }] },
        voice: { provider: cfg.voiceProvider, voiceId: cfg.voiceId },
        firstMessage: `Namaste, main ${agent.name} bol rahi hoon. Main aapki kya madad kar sakti hoon?`,
        ...(cfg.webhookUrl ? { server: { url: cfg.webhookUrl } } : {}),
      }),
    });
    if (!assistant?.id) throw new Error('Vapi did not return an assistant ID.');
    return { provider: 'vapi', externalAgentId: assistant.id };
  }

  async startCall({ agent, contact, direction = 'outbound', purpose = 'customer_call' }) {
    const cfg = config();
    if (direction !== 'outbound') throw new Error('Vapi outbound adapter currently supports outbound calls only.');
    if (!cfg.phoneNumberId) {
      const error = new Error('Set VAPI_PHONE_NUMBER_ID to an active Vapi phone number ID.');
      error.code = 'VAPI_PHONE_NUMBER_NOT_CONFIGURED';
      throw error;
    }
    if (!agent.externalAgentId) throw new Error('Publish this Vapi assistant before starting a call.');
    const call = await vapiRequest('/call', {
      method: 'POST',
      body: JSON.stringify({
        assistantId: agent.externalAgentId,
        phoneNumberId: cfg.phoneNumberId,
        customer: { number: contact.phone, name: contact.name },
      }),
    });
    if (!call?.id) throw new Error('Vapi did not return a call ID.');
    return {
      provider: 'vapi',
      providerCallId: call.id,
      status: call.status || 'queued',
      direction,
      purpose,
      transcript: [],
      summary: 'Call initiated through Vapi. Final outcome will be updated from Vapi call events.',
      durationSeconds: 0,
      language: agent.languages?.[0] || 'hi-IN',
      knowledgeUsed: false,
    };
  }
}
