import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { read, write, insert } from './store.js';
import { MockVoiceProvider } from './providers/mock.js';
import { generateAssistantReply, getLLMConfig } from './providers/llm.js';
import { verifyFirebaseToken } from './middleware/firebaseAuth.js';

const app=express(); const PORT=Number(process.env.PORT||3000);
app.use(helmet()); app.use(cors({origin:process.env.WEB_ORIGIN||'http://127.0.0.1:5173'})); app.use(express.json({limit:'1mb'})); app.use(morgan('dev'));
const voice=new MockVoiceProvider();
const agentSchema=z.object({name:z.string().min(2).max(60),businessType:z.string().default('general'),provider:z.literal('mock').default('mock'),languages:z.array(z.enum(['hi-IN','en-IN','hinglish'])).min(1),voice:z.string().default('warm-female'),systemPrompt:z.string().max(5000).default('You are a helpful business assistant.')});
const contactSchema=z.object({name:z.string().min(2),phone:z.string().regex(/^\+[1-9]\d{7,14}$/),consentStatus:z.enum(['test_only','consented','unknown']).default('unknown')});
const knowledgeSchema=z.object({businessName:z.string().min(2).max(120),businessType:z.string().max(160).default('general business'),ownerName:z.string().max(120).default(''),address:z.string().max(300).default(''),products:z.string().max(2000).default(''),ageRange:z.string().max(120).default(''),hours:z.string().max(160).default(''),closedDays:z.string().max(120).default(''),deliveryAreas:z.string().max(500).default(''),paymentMethods:z.string().max(300).default(''),callbackPolicy:z.string().max(1000).default('If unsure, offer a callback.')} );
app.get('/health',(_req,res)=>res.json({ok:true,service:'narayan-ai-api',version:'0.1.0-alpha.5',provider:'mock',aiConfigured:Boolean(getLLMConfig().apiKey),timestamp:new Date().toISOString()}));
const api=express.Router();
api.use(verifyFirebaseToken);
const scopedRead = (collection, req) => read(collection).filter((item) => item.tenantId === req.identity.tenantId);
const scopedFind = (collection, id, req) => scopedRead(collection, req).find((item) => item.id === id) || null;
api.get('/dashboard',(req,res)=>{const calls=scopedRead('calls',req);res.json({success:true,data:{agents:scopedRead('agents',req).length,contacts:scopedRead('contacts',req).length,totalCalls:calls.length,completedCalls:calls.filter(c=>c.status==='completed').length,totalMinutes:Math.round(calls.reduce((n,c)=>n+(c.durationSeconds||0),0)/60),recentCalls:calls.slice(0,5)}})});

api.post('/voice/chat', async (req, res) => {
  const schema = z.object({
    agentId: z.string().min(1),
    messages: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().min(1).max(4000),
    })).min(1).max(20),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: parsed.error.flatten() });
  const agent = scopedFind('agents', parsed.data.agentId, req);
  if (!agent) return res.status(404).json({ success: false, error: 'Agent not found in this workspace.' });
  const messages = parsed.data.messages.slice(-12);
  if (messages[messages.length - 1]?.role !== 'user') {
    return res.status(400).json({ success: false, error: 'The last conversation message must be from the user.' });
  }
  const knowledge = read('knowledge').find(item => item.tenantId === req.identity.tenantId) || null;
  try {
    const reply = await generateAssistantReply({ agent, knowledge, messages });
    res.json({ success: true, data: { reply, provider: 'openai-compatible', model: getLLMConfig().model } });
  } catch (error) {
    const status = error.code === 'AI_NOT_CONFIGURED' ? 503 : (error.status || 502);
    res.status(status).json({ success: false, error: error.message || 'AI conversation failed.' });
  }
});

api.get('/knowledge',(req,res)=>{const knowledge=read('knowledge').find(item=>item.tenantId===req.identity.tenantId)||null;res.json({success:true,data:knowledge})});
api.put('/knowledge',(req,res)=>{if(!['owner','admin'].includes(req.identity.role))return res.status(403).json({success:false,error:'Only workspace owners or admins can edit business knowledge'});const parsed=knowledgeSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,error:parsed.error.flatten()});const knowledge={id:'knowledge_'+req.identity.tenantId,tenantId:req.identity.tenantId,...parsed.data,updatedAt:new Date().toISOString()};const all=read('knowledge').filter(item=>item.tenantId!==req.identity.tenantId);all.push(knowledge);write('knowledge',all);res.json({success:true,data:knowledge})});
api.get('/agents',(req,res)=>res.json({success:true,data:scopedRead('agents',req)}));
api.post('/agents',(req,res)=>{const parsed=agentSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,error:parsed.error.flatten()});const now=new Date().toISOString();const agent={id:`agent_${randomUUID().slice(0,8)}`,tenantId:req.identity.tenantId,createdBy:req.identity.uid,...parsed.data,status:'draft',createdAt:now,updatedAt:now};insert('agents',agent);res.status(201).json({success:true,data:agent})});
api.patch('/agents/:id',(req,res)=>{const agents=read('agents');const i=agents.findIndex(a=>a.id===req.params.id&&a.tenantId===req.identity.tenantId);if(i<0)return res.status(404).json({success:false,error:'Agent not found'});const parsed=agentSchema.partial().safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,error:parsed.error.flatten()});agents[i]={...agents[i],...parsed.data,updatedAt:new Date().toISOString()};write('agents',agents);res.json({success:true,data:agents[i]})});
api.post('/agents/:id/publish',async(req,res)=>{const agents=read('agents');const i=agents.findIndex(a=>a.id===req.params.id&&a.tenantId===req.identity.tenantId);if(i<0)return res.status(404).json({success:false,error:'Agent not found'});const external=await voice.createAgent(agents[i]);agents[i]={...agents[i],...external,status:'published',updatedAt:new Date().toISOString()};write('agents',agents);res.json({success:true,data:agents[i]})});
api.post('/agents/:id/test',async(req,res)=>{const agent=scopedFind('agents',req.params.id,req);if(!agent)return res.status(404).json({success:false,error:'Agent not found'});const contact={name:'Local Test Caller',phone:'+910000000000'};const result=await voice.startCall({agent,contact,direction:'inbound',purpose:'agent_test'});res.json({success:true,data:result})});
api.get('/calls',(req,res)=>res.json({success:true,data:scopedRead('calls',req)}));
api.get('/calls/:id',(req,res)=>{const call=scopedFind('calls',req.params.id,req);if(!call)return res.status(404).json({success:false,error:'Call not found'});res.json({success:true,data:call})});
api.post('/calls',async(req,res)=>{const schema=z.object({agentId:z.string(),contactId:z.string(),direction:z.enum(['inbound','outbound']).default('outbound'),purpose:z.string().default('demo_test')});const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,error:parsed.error.flatten()});const agent=scopedFind('agents',parsed.data.agentId,req);const contact=scopedFind('contacts',parsed.data.contactId,req);if(!agent||!contact)return res.status(404).json({success:false,error:'Agent or contact not found'});if(parsed.data.direction==='outbound'&&!['consented','test_only'].includes(contact.consentStatus))return res.status(403).json({success:false,error:'Outbound call blocked: contact consent is not recorded.'});const knowledge=read('knowledge').find(item=>item.tenantId===req.identity.tenantId)||null;const result=await voice.startCall({agent,contact,knowledge,...parsed.data});const call={id:`call_${randomUUID().slice(0,8)}`,tenantId:req.identity.tenantId,agentId:agent.id,agentName:agent.name,contactId:contact.id,contactName:contact.name,phone:contact.phone,...result,createdAt:new Date().toISOString(),estimatedCost:0};insert('calls',call);res.status(201).json({success:true,data:call})});
api.get('/contacts',(req,res)=>res.json({success:true,data:scopedRead('contacts',req)}));
api.post('/contacts',(req,res)=>{const parsed=contactSchema.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,error:parsed.error.flatten()});const contact={id:`contact_${randomUUID().slice(0,8)}`,tenantId:req.identity.tenantId,createdBy:req.identity.uid,...parsed.data,tags:[],createdAt:new Date().toISOString()};insert('contacts',contact);res.status(201).json({success:true,data:contact})});
app.use('/api/v1',api);
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({success:false,error:'Internal server error'})});
app.listen(PORT,'127.0.0.1',()=>console.log(`Narayan AI API running at http://127.0.0.1:${PORT}`));
