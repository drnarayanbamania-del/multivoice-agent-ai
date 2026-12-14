/** Firebase ID-token verification and active tenant membership enforcement. */
import { getFirebaseAdmin } from '../firebaseAdmin.js';
export async function verifyFirebaseToken(req,res,next){
 if(process.env.FIREBASE_AUTH_REQUIRED!=='true'){
  if(process.env.NODE_ENV==='production')return res.status(503).json({success:false,error:'Firebase authentication must be enabled in production.'});
  if(process.env.DATA_STORE==='firestore')return res.status(503).json({success:false,error:'Firestore mode requires Firebase authentication.'});
  req.identity={uid:'local-demo-user',tenantId:'tenant_demo',role:'owner',mode:'local-demo'};return next();
 }
 try{
  const header=req.headers.authorization||'';const token=header.startsWith('Bearer ')?header.slice(7):'';
  if(!token)return res.status(401).json({success:false,error:'Missing Firebase ID token'});
  const tenantId=String(req.headers['x-tenant-id']||'').trim();
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(tenantId))return res.status(400).json({success:false,error:'A valid X-Tenant-Id workspace header is required'});
  const {auth,db}=await getFirebaseAdmin();const decoded=await auth.verifyIdToken(token,true);
  const member=await db.doc(`tenants/${tenantId}/members/${decoded.uid}`).get();
  if(!member.exists||member.data()?.status!=='active')return res.status(403).json({success:false,error:'You are not an active member of this workspace'});
  req.identity={uid:decoded.uid,tenantId,role:['owner','admin','member'].includes(member.data()?.role)?member.data().role:'member',mode:'firebase'};return next();
 }catch(error){
  if(['auth/id-token-revoked','auth/id-token-expired','auth/argument-error'].includes(error?.code))return res.status(401).json({success:false,error:'Invalid, expired, or revoked Firebase ID token'});
  console.error('[auth] Firebase verification failed:',error?.message||error);return res.status(503).json({success:false,error:'Authentication service unavailable'});
 }
}
