const DEFAULT_MODEL = 'gpt-4o-mini';

export function getLLMConfig(env = process.env) {
  return {
    apiKey: env.OPENAI_API_KEY || '',
    baseUrl: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    model: env.OPENAI_MODEL || DEFAULT_MODEL,
  };
}

export function buildBusinessSystemPrompt({ agent, knowledge }) {
  const business = knowledge ? [
    `Business: ${knowledge.businessName || ''}`,
    `Category: ${knowledge.businessType || ''}`,
    `Owner: ${knowledge.ownerName || ''}`,
    `Address: ${knowledge.address || ''}`,
    `Products/services: ${knowledge.products || ''}`,
    `Age range: ${knowledge.ageRange || ''}`,
    `Opening hours: ${knowledge.hours || ''}`,
    `Closed days: ${knowledge.closedDays || ''}`,
    `Delivery coverage: ${knowledge.deliveryAreas || ''}`,
    `Payment methods: ${knowledge.paymentMethods || ''}`,
    `If unsure: ${knowledge.callbackPolicy || 'Offer a staff callback.'}`,
  ].join('\n') : 'No verified business knowledge is configured.';
  return [
    agent?.systemPrompt || 'You are a helpful business voice assistant.',
    'You are speaking in a live customer conversation. Be concise, natural, polite, and easy to understand when spoken aloud.',
    'Use the customer language where possible. Never invent prices, stock, sizes, delivery promises, policies, or other business facts.',
    'If a fact is missing or uncertain, say so and offer a staff callback.',
    'Do not claim that you placed an order, booked an appointment, or contacted staff unless a connected tool confirms it.',
    'Verified business knowledge:',
    business,
  ].join('\n\n');
}

export async function generateAssistantReply({ agent, knowledge, messages, env = process.env, fetchImpl = fetch }) {
  const config = getLLMConfig(env);
  if (!config.apiKey) {
    const error = new Error('AI provider is not configured. Add OPENAI_API_KEY to the API server .env file and restart the API.');
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      max_tokens: 350,
      messages: [
        { role: 'system', content: buildBusinessSystemPrompt({ agent, knowledge }) },
        ...messages,
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const error = new Error(`AI provider request failed (${response.status}). ${detail.slice(0, 300)}`);
    error.status = response.status >= 500 ? 502 : 502;
    throw error;
  }
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI provider returned an empty response.');
  }
  return content.trim();
}
