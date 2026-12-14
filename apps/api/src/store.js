import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.resolve(process.env.DATA_FILE || path.join(here, '../data/db.json'));
const initial = { tenants:[{id:'tenant_demo',name:'Narayan Demo Workspace',businessType:'retail',createdAt:new Date().toISOString()}], agents:[{id:'agent_priya',tenantId:'tenant_demo',name:'Priya',businessType:'retail',provider:'mock',languages:['hi-IN','en-IN'],voice:'warm-female',systemPrompt:'You are Priya, a helpful and polite Hindi-English retail assistant. Answer only from approved business information. If unsure, offer a callback.',status:'published',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}], contacts:[{id:'contact_demo',tenantId:'tenant_demo',name:'Demo Customer',phone:'+919999999999',consentStatus:'test_only',tags:['demo'],createdAt:new Date().toISOString()}], calls:[], knowledge:[{id:'knowledge_joji',tenantId:'tenant_demo',businessName:'JOJI KIDS ZONE',businessType:'children clothing and footwear store',ownerName:'Mr. Sanjeev Kumar Richhariya',address:'Near Sanskar Hospital, AB Road, Dewas, Madhya Pradesh, India',products:'Children’s clothes and footwear for newborns to 14 years.',ageRange:'Newborn to 14 years',hours:'Daily, 10:30 AM to 11:00 PM',closedDays:'No weekly off day',deliveryAreas:'Home delivery available in Dewas.',paymentMethods:'Cash, UPI, and card',callbackPolicy:'If exact size, stock, price, or delivery timing is not known, do not guess. Offer a staff callback or ask the customer to contact the store.',updatedAt:new Date().toISOString()}] };
fs.mkdirSync(path.dirname(dataFile),{recursive:true});
if(!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify(initial,null,2));
let db=JSON.parse(fs.readFileSync(dataFile,'utf8'));
// Backward-compatible migration for local databases created before business knowledge existed.
if (!Array.isArray(db.knowledge)) {
  const previous = db.knowledge && typeof db.knowledge === 'object' ? db.knowledge : null;
  db.knowledge = previous ? [previous] : structuredClone(initial.knowledge);
  fs.writeFileSync(dataFile, JSON.stringify(db, null, 2));
}
export function read(collection){return structuredClone(db[collection]||[])}
export function write(collection,items){db[collection]=items;fs.writeFileSync(dataFile,JSON.stringify(db,null,2));return structuredClone(items)}
export function insert(collection,item){const items=read(collection);items.unshift(item);write(collection,items);return item}
export function findById(collection,id){return read(collection).find(x=>x.id===id)||null}
