import { randomUUID } from 'node:crypto';

function buildKnowledgeTranscript(agent, knowledge, contact) {
  const store = knowledge || {};
  const business = store.businessName || 'the business';
  const greeting = `Namaste, main ${agent.name} bol rahi hoon. ${business} mein aapka swagat hai. Main aapki kya madad kar sakti hoon?`;
  const question = 'Kya aapke yahan 5 saal ke bachche ke liye kapde aur footwear milte hain? Dewas mein delivery aur store timing kya hai?';
  const productAnswer = store.products
    ? `${store.products} ${store.ageRange ? `Age range: ${store.ageRange}. ` : ''}Exact size aur stock ki pushti staff se karni hogi.`
    : 'Main product range ki pakki jankari abhi nahi dekh pa rahi hoon. Main aapke liye staff callback arrange karne ka sujhav dungi.';
  const deliveryAnswer = `${store.deliveryAreas || 'Delivery ki jankari abhi confirm nahi hai.'} ${store.hours ? `Store timing: ${store.hours}.` : ''} ${store.closedDays ? `Weekly off: ${store.closedDays}.` : ''} ${store.paymentMethods ? `Payment: ${store.paymentMethods}.` : ''}`.trim();
  return [
    { role: 'assistant', text: greeting },
    { role: 'user', text: question },
    { role: 'assistant', text: productAnswer },
    { role: 'assistant', text: deliveryAnswer },
  ];
}

export class MockVoiceProvider {
  async createAgent(config) { return { provider: 'mock', externalAgentId: `mock_${config.id}` }; }
  async startCall({ agent, contact, direction = 'outbound', purpose = 'demo_test', knowledge = null }) {
    const transcript = buildKnowledgeTranscript(agent, knowledge, contact);
    return {
      provider: 'mock',
      providerCallId: `mockcall_${randomUUID()}`,
      status: 'completed',
      direction,
      purpose,
      transcript,
      summary: `Mock ${direction} call with ${contact.name}. Business knowledge for ${knowledge?.businessName || 'the workspace'} was used. No real phone call was placed.`,
      durationSeconds: 48,
      language: agent.languages?.[0] || 'hi-IN',
      knowledgeUsed: Boolean(knowledge),
    };
  }
}
