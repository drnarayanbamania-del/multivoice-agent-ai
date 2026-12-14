import test from 'node:test';
import assert from 'node:assert/strict';
import { MockVoiceProvider } from '../src/providers/mock.js';

test('mock call answers using approved business knowledge without inventing stock or price', async () => {
  const provider = new MockVoiceProvider();
  const knowledge = {
    businessName: 'JOJI KIDS ZONE',
    products: 'Children’s clothes and footwear for newborns to 14 years.',
    ageRange: 'Newborn to 14 years',
    deliveryAreas: 'Home delivery available in Dewas.',
    hours: 'Daily, 10:30 AM to 11:00 PM',
    closedDays: 'No weekly off day',
    paymentMethods: 'Cash, UPI, and card',
  };
  const result = await provider.startCall({
    agent: { id: 'agent_priya', name: 'Priya', languages: ['hi-IN'] },
    contact: { name: 'Test Customer' },
    knowledge,
  });
  const transcript = result.transcript.map((turn) => turn.text).join(' ');
  assert.match(transcript, /newborns to 14 years/i);
  assert.match(transcript, /Dewas/i);
  assert.match(transcript, /10:30 AM to 11:00 PM/i);
  assert.match(transcript, /Cash, UPI, and card/i);
  assert.match(transcript, /Exact size aur stock/i);
  assert.equal(result.knowledgeUsed, true);
  assert.match(result.summary, /No real phone call was placed/);
});
