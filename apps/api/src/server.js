import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { listRecords, getRecord, insertRecord, updateRecord, upsertKnowledge } from './supabaseStore.js';
import { MockVoiceProvider } from './providers/mock.js';
import { generateAssistantReply, getLLMConfig } from './providers/llm.js';
import { verifySupabaseToken } from './middleware/supabaseAuth.js';
import { loadConfig } from './config/env.js';

const app = express();
const config = loadConfig();
const PORT = config.port;
app.use(helmet());
app.use(cors({ origin(origin, callback) {
  if (!origin || config.webOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin is not allowed by CORS.'));
} }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

const voice = new MockVoiceProvider();
const route = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const agentSchema = z.object({
  name: z.string().min(2).max(60),
  businessType: z.string().default('general'),
  provider: z.literal('mock').default('mock'),
  languages: z.array(z.enum(['hi-IN', 'en-IN', 'hinglish'])).min(1),
  voice: z.string().default('warm-female'),
  systemPrompt: z.string().max(5000).default('You are a helpful business assistant.'),
});
const contactSchema = z.object({
  name: z.string().min(2),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  consentStatus: z.enum(['test_only', 'consented', 'unknown']).default('unknown'),
});
const knowledgeSchema = z.object({
  businessName: z.string().min(2).max(120),
  businessType: z.string().max(160).default('general business'),
  ownerName: z.string().max(120).default(''),
  address: z.string().max(300).default(''),
  products: z.string().max(2000).default(''),
  ageRange: z.string().max(120).default(''),
  hours: z.string().max(160).default(''),
  closedDays: z.string().max(120).default(''),
  deliveryAreas: z.string().max(500).default(''),
  paymentMethods: z.string().max(300).default(''),
  callbackPolicy: z.string().max(1000).default('If unsure, offer a callback.'),
});

app.get('/health', (_req, res) => res.json({
  ok: true,
  service: 'narayan-ai-api',
  version: '0.1.0-alpha.5',
  provider: 'mock',
  persistence: 'supabase',
  aiConfigured: Boolean(getLLMConfig().apiKey),
  timestamp: new Date().toISOString(),
}));

const api = express.Router();
api.use(verifySupabaseToken);
const scopedRead = (collection, req) => listRecords(collection, req.identity.tenantId);
const scopedFind = (collection, id, req) => getRecord(collection, id, req.identity.tenantId);
const getKnowledge = async (req) => (await listRecords('knowledge', req.identity.tenantId))[0] || null;

api.get('/dashboard', route(async (req, res) => {
  const [agents, contacts, calls] = await Promise.all([
    scopedRead('agents', req), scopedRead('contacts', req), scopedRead('calls', req),
  ]);
  res.json({ success: true, data: {
    agents: agents.length,
    contacts: contacts.length,
    totalCalls: calls.length,
    completedCalls: calls.filter((call) => call.status === 'completed').length,
    totalMinutes: Math.round(calls.reduce((sum, call) => sum + (call.durationSeconds || 0), 0) / 60),
    recentCalls: calls.slice(0, 5),
  }});
}));

api.post('/voice/chat', route(async (req, res) => {
  const schema = z.object({
    agentId: z.string().min(1),
    messages: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().min(1).max(4000),
    })).min(1).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const agent = await scopedFind('agents', parsed.data.agentId, req);
  if (!agent) return res.status(404).json({ success: false, error: 'Agent not found in this workspace.' });
  const messages = parsed.data.messages.slice(-12);
  if (messages[messages.length - 1]?.role !== 'user') {
    return res.status(400).json({ success: false, error: 'The last conversation message must be from the user.' });
  }
  try {
    const reply = await generateAssistantReply({ agent, knowledge: await getKnowledge(req), messages });
    res.json({ success: true, data: { reply, provider: 'openai-compatible', model: getLLMConfig().model } });
  } catch (error) {
    const status = error.code === 'AI_NOT_CONFIGURED' ? 503 : (error.status || 502);
    res.status(status).json({ success: false, error: error.message || 'AI conversation failed.' });
  }
}));

api.get('/knowledge', route(async (req, res) => {
  res.json({ success: true, data: await getKnowledge(req) });
}));
api.put('/knowledge', route(async (req, res) => {
  if (!['owner', 'admin'].includes(req.identity.role)) {
    return res.status(403).json({ success: false, error: 'Only workspace owners or admins can edit business knowledge.' });
  }
  const parsed = knowledgeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const knowledge = {
    id: `knowledge_${req.identity.tenantId}`,
    tenantId: req.identity.tenantId,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  res.json({ success: true, data: await upsertKnowledge(knowledge) });
}));

api.get('/agents', route(async (req, res) => {
  res.json({ success: true, data: await scopedRead('agents', req) });
}));
api.post('/agents', route(async (req, res) => {
  if (!['owner', 'admin'].includes(req.identity.role)) {
    return res.status(403).json({ success: false, error: 'Only workspace owners or admins can create agents.' });
  }
  const parsed = agentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const now = new Date().toISOString();
  const agent = {
    id: `agent_${randomUUID().slice(0, 8)}`,
    tenantId: req.identity.tenantId,
    createdBy: req.identity.uid,
    ...parsed.data,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  };
  res.status(201).json({ success: true, data: await insertRecord('agents', agent) });
}));
api.patch('/agents/:id', route(async (req, res) => {
  if (!['owner', 'admin'].includes(req.identity.role)) {
    return res.status(403).json({ success: false, error: 'Only workspace owners or admins can update agents.' });
  }
  const parsed = agentSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const updated = await updateRecord('agents', req.params.id, req.identity.tenantId, {
    ...parsed.data, updatedAt: new Date().toISOString(),
  });
  if (!updated) return res.status(404).json({ success: false, error: 'Agent not found.' });
  res.json({ success: true, data: updated });
}));
api.post('/agents/:id/publish', route(async (req, res) => {
  if (!['owner', 'admin'].includes(req.identity.role)) {
    return res.status(403).json({ success: false, error: 'Only workspace owners or admins can publish agents.' });
  }
  const agent = await scopedFind('agents', req.params.id, req);
  if (!agent) return res.status(404).json({ success: false, error: 'Agent not found.' });
  const external = await voice.createAgent(agent);
  const updated = await updateRecord('agents', agent.id, req.identity.tenantId, {
    ...external, status: 'published', updatedAt: new Date().toISOString(),
  });
  res.json({ success: true, data: updated });
}));
api.post('/agents/:id/test', route(async (req, res) => {
  const agent = await scopedFind('agents', req.params.id, req);
  if (!agent) return res.status(404).json({ success: false, error: 'Agent not found.' });
  const result = await voice.startCall({
    agent,
    contact: { name: 'Local Test Caller', phone: '+910000000000' },
    direction: 'inbound',
    purpose: 'agent_test',
    knowledge: await getKnowledge(req),
  });
  res.json({ success: true, data: result });
}));

api.get('/calls', route(async (req, res) => {
  res.json({ success: true, data: await scopedRead('calls', req) });
}));
api.get('/calls/:id', route(async (req, res) => {
  const call = await scopedFind('calls', req.params.id, req);
  if (!call) return res.status(404).json({ success: false, error: 'Call not found.' });
  res.json({ success: true, data: call });
}));
api.post('/calls', route(async (req, res) => {
  const schema = z.object({
    agentId: z.string(),
    contactId: z.string(),
    direction: z.enum(['inbound', 'outbound']).default('outbound'),
    purpose: z.string().default('demo_test'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const [agent, contact] = await Promise.all([
    scopedFind('agents', parsed.data.agentId, req),
    scopedFind('contacts', parsed.data.contactId, req),
  ]);
  if (!agent || !contact) return res.status(404).json({ success: false, error: 'Agent or contact not found.' });
  if (parsed.data.direction === 'outbound' && !['consented', 'test_only'].includes(contact.consentStatus)) {
    return res.status(403).json({ success: false, error: 'Outbound call blocked: contact consent is not recorded.' });
  }
  const knowledge = await getKnowledge(req);
  const result = await voice.startCall({ agent, contact, knowledge, ...parsed.data });
  const call = {
    id: `call_${randomUUID().slice(0, 8)}`,
    tenantId: req.identity.tenantId,
    agentId: agent.id,
    agentName: agent.name,
    contactId: contact.id,
    contactName: contact.name,
    phone: contact.phone,
    ...result,
    createdAt: new Date().toISOString(),
    estimatedCost: 0,
  };
  res.status(201).json({ success: true, data: await insertRecord('calls', call) });
}));

api.get('/contacts', route(async (req, res) => {
  res.json({ success: true, data: await scopedRead('contacts', req) });
}));
api.post('/contacts', route(async (req, res) => {
  if (!['owner', 'admin'].includes(req.identity.role)) {
    return res.status(403).json({ success: false, error: 'Only workspace owners or admins can add contacts.' });
  }
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const contact = {
    id: `contact_${randomUUID().slice(0, 8)}`,
    tenantId: req.identity.tenantId,
    createdBy: req.identity.uid,
    ...parsed.data,
    tags: [],
    createdAt: new Date().toISOString(),
  };
  res.status(201).json({ success: true, data: await insertRecord('contacts', contact) });
}));

app.use('/api/v1', api);
app.use((err, _req, res, _next) => {
  console.error('[api] Request failed:', err?.message || err);
  const status = err.code === 'SUPABASE_NOT_CONFIGURED' ? 503 : (err.status >= 400 && err.status < 500 ? 502 : 500);
  res.status(status).json({
    success: false,
    error: status === 503 ? 'Supabase database is not configured on the API server.' : 'Internal server error.',
  });
});
app.listen(PORT, config.host, () => console.log(`Narayan AI API listening on ${config.host}:${PORT}`));
