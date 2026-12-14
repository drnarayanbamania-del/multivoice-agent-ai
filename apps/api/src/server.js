import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { read, insert, upsert } from './store.js';
import { MockVoiceProvider } from './providers/mock.js';
import { generateAssistantReply, getLLMConfig } from './providers/llm.js';
import { verifyFirebaseToken } from './middleware/firebaseAuth.js';

if (process.env.DATA_STORE === 'firestore' && process.env.FIREBASE_AUTH_REQUIRED !== 'true') {
  throw new Error('Unsafe configuration: DATA_STORE=firestore requires FIREBASE_AUTH_REQUIRED=true.');
}
if (process.env.NODE_ENV === 'production' && process.env.DATA_STORE !== 'firestore') {
  throw new Error('Unsafe configuration: production requires DATA_STORE=firestore.');
}

const app = express();
const PORT = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.WEB_ORIGIN || 'http://127.0.0.1:5173').split(',').map((value) => value.trim()).filter(Boolean);
app.use(helmet());
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin not allowed by CORS'));
} }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

const voice = new MockVoiceProvider();
const agentSchema = z.object({
  name: z.string().min(2).max(60), businessType: z.string().default('general'),
  provider: z.literal('mock').default('mock'), languages: z.array(z.enum(['hi-IN', 'en-IN', 'hinglish'])).min(1),
  voice: z.string().default('warm-female'), systemPrompt: z.string().max(5000).default('You are a helpful business assistant.'),
});
const contactSchema = z.object({
  name: z.string().min(2), phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  consentStatus: z.enum(['test_only', 'consented', 'unknown']).default('unknown'),
});
const knowledgeSchema = z.object({
  businessName: z.string().min(2).max(120), businessType: z.string().max(160).default('general business'),
  ownerName: z.string().max(120).default(''), address: z.string().max(300).default(''),
  products: z.string().max(2000).default(''), ageRange: z.string().max(120).default(''),
  hours: z.string().max(160).default(''), closedDays: z.string().max(120).default(''),
  deliveryAreas: z.string().max(500).default(''), paymentMethods: z.string().max(300).default(''),
  callbackPolicy: z.string().max(1000).default('If unsure, offer a callback.'),
});
const tenantRead = (collection, req) => read(collection, req.identity.tenantId);
const tenantFind = async (collection, id, req) => (await tenantRead(collection, req)).find((item) => item.id === id) || null;

app.get('/health', (_req, res) => res.json({
  ok: true, service: 'narayan-ai-api', version: '0.1.0-alpha.5',
  provider: 'mock', storage: process.env.DATA_STORE === 'firestore' ? 'firestore' : 'local-json',
  aiConfigured: Boolean(getLLMConfig().apiKey), timestamp: new Date().toISOString(),
}));

const api = express.Router();
api.use(verifyFirebaseToken);

api.get('/dashboard', async (req, res, next) => {
  try {
    const [agents, contacts, calls] = await Promise.all([tenantRead('agents', req), tenantRead('contacts', req), tenantRead('calls', req)]);
    res.json({ success: true, data: {
      agents: agents.length, contacts: contacts.length, totalCalls: calls.length,
      completedCalls: calls.filter((call) => call.status === 'completed').length,
      totalMinutes: Math.round(calls.reduce((sum, call) => sum + (call.durationSeconds || 0), 0) / 60),
      recentCalls: calls.slice(0, 5),
    } });
  } catch (error) { next(error); }
});

api.post('/voice/chat', async (req, res, next) => {
  const schema = z.object({
    agentId: z.string().min(1),
    messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(4000) })).min(1).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const agent = await tenantFind('agents', parsed.data.agentId, req);
    if (!agent) return res.status(404).json({ success: false, error: 'Agent not found in this workspace.' });
    const messages = parsed.data.messages.slice(-12);
    if (messages[messages.length - 1]?.role !== 'user') return res.status(400).json({ success: false, error: 'The last conversation message must be from the user.' });
    const knowledge = (await tenantRead('knowledge', req))[0] || null;
    const reply = await generateAssistantReply({ agent, knowledge, messages });
    res.json({ success: true, data: { reply, provider: 'openai-compatible', model: getLLMConfig().model } });
  } catch (error) {
    if (error.code === 'AI_NOT_CONFIGURED' || error.status) return res.status(error.code === 'AI_NOT_CONFIGURED' ? 503 : error.status).json({ success: false, error: error.message || 'AI conversation failed.' });
    next(error);
  }
});

api.get('/knowledge', async (req, res, next) => {
  try { res.json({ success: true, data: (await tenantRead('knowledge', req))[0] || null }); } catch (error) { next(error); }
});
api.put('/knowledge', async (req, res, next) => {
  if (!['owner', 'admin'].includes(req.identity.role)) return res.status(403).json({ success: false, error: 'Only workspace owners or admins can edit business knowledge' });
  const parsed = knowledgeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const knowledge = { id: `knowledge_${req.identity.tenantId}`, tenantId: req.identity.tenantId, ...parsed.data, updatedAt: new Date().toISOString() };
    await upsert('knowledge', knowledge);
    res.json({ success: true, data: knowledge });
  } catch (error) { next(error); }
});

api.get('/agents', async (req, res, next) => {
  try { res.json({ success: true, data: await tenantRead('agents', req) }); } catch (error) { next(error); }
});
api.post('/agents', async (req, res, next) => {
  const parsed = agentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const now = new Date().toISOString();
    const agent = { id: `agent_${randomUUID().slice(0, 8)}`, tenantId: req.identity.tenantId, createdBy: req.identity.uid, ...parsed.data, status: 'draft', createdAt: now, updatedAt: now };
    await insert('agents', agent);
    res.status(201).json({ success: true, data: agent });
  } catch (error) { next(error); }
});
api.patch('/agents/:id', async (req, res, next) => {
  const parsed = agentSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const agents = await tenantRead('agents', req);
    const current = agents.find((agent) => agent.id === req.params.id);
    if (!current) return res.status(404).json({ success: false, error: 'Agent not found' });
    const updated = { ...current, ...parsed.data, updatedAt: new Date().toISOString() };
    await upsert('agents', updated);
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});
api.post('/agents/:id/publish', async (req, res, next) => {
  try {
    const agent = await tenantFind('agents', req.params.id, req);
    if (!agent) return res.status(404).json({ success: false, error: 'Agent not found' });
    const external = await voice.createAgent(agent);
    const updated = { ...agent, ...external, status: 'published', updatedAt: new Date().toISOString() };
    await upsert('agents', updated);
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});
api.post('/agents/:id/test', async (req, res, next) => {
  try {
    const agent = await tenantFind('agents', req.params.id, req);
    if (!agent) return res.status(404).json({ success: false, error: 'Agent not found' });
    const result = await voice.startCall({ agent, contact: { name: 'Local Test Caller', phone: '+910000000000' }, direction: 'inbound', purpose: 'agent_test' });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});

api.get('/calls', async (req, res, next) => {
  try { res.json({ success: true, data: await tenantRead('calls', req) }); } catch (error) { next(error); }
});
api.get('/calls/:id', async (req, res, next) => {
  try {
    const call = await tenantFind('calls', req.params.id, req);
    if (!call) return res.status(404).json({ success: false, error: 'Call not found' });
    res.json({ success: true, data: call });
  } catch (error) { next(error); }
});
api.post('/calls', async (req, res, next) => {
  const schema = z.object({ agentId: z.string(), contactId: z.string(), direction: z.enum(['inbound', 'outbound']).default('outbound'), purpose: z.string().default('demo_test') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const [agent, contact, knowledgeList] = await Promise.all([
      tenantFind('agents', parsed.data.agentId, req), tenantFind('contacts', parsed.data.contactId, req), tenantRead('knowledge', req),
    ]);
    if (!agent || !contact) return res.status(404).json({ success: false, error: 'Agent or contact not found' });
    if (parsed.data.direction === 'outbound' && !['consented', 'test_only'].includes(contact.consentStatus)) {
      return res.status(403).json({ success: false, error: 'Outbound call blocked: contact consent is not recorded.' });
    }
    const result = await voice.startCall({ agent, contact, knowledge: knowledgeList[0] || null, ...parsed.data });
    const call = {
      id: `call_${randomUUID().slice(0, 8)}`, tenantId: req.identity.tenantId, agentId: agent.id,
      agentName: agent.name, contactId: contact.id, contactName: contact.name, phone: contact.phone,
      ...result, createdAt: new Date().toISOString(), estimatedCost: 0,
    };
    await insert('calls', call);
    res.status(201).json({ success: true, data: call });
  } catch (error) { next(error); }
});

api.get('/contacts', async (req, res, next) => {
  try { res.json({ success: true, data: await tenantRead('contacts', req) }); } catch (error) { next(error); }
});
api.post('/contacts', async (req, res, next) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  try {
    const contact = { id: `contact_${randomUUID().slice(0, 8)}`, tenantId: req.identity.tenantId, createdBy: req.identity.uid, ...parsed.data, tags: [], createdAt: new Date().toISOString() };
    await insert('contacts', contact);
    res.status(201).json({ success: true, data: contact });
  } catch (error) { next(error); }
});

app.use('/api/v1', api);
app.use((err, _req, res, _next) => {
  console.error('[api] Request failed:', err?.message || err);
  res.status(500).json({ success: false, error: 'Internal server error' });
});
app.listen(PORT, '0.0.0.0', () => console.log(`Narayan AI API listening on 0.0.0.0:${PORT}`));
