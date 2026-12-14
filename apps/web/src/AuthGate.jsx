import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { AudioLines, ShieldCheck } from 'lucide-react';
import { auth, firebaseConfigured } from './lib/firebase.js';

export default function AuthGate({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!firebaseConfigured);
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState(localStorage.getItem('narayan_tenant_id') || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(auth, (nextUser) => { setUser(nextUser); setReady(true); });
  }, []);

  if (!firebaseConfigured) return children;
  if (!ready) return <div className="auth-screen"><div className="auth-card">Checking Firebase session…</div></div>;
  if (!user) return <div className="auth-screen"><form className="auth-card" onSubmit={async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'login') await signInWithEmailAndPassword(auth, email.trim(), password);
      else await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) { setError(err.message || 'Authentication failed'); }
    finally { setBusy(false); }
  }}><div className="auth-brand"><AudioLines size={28}/><b>NARAYAN AI <span>VOICE</span></b></div><h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p>Sign in to access your secured workspace.</p><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={6} autoComplete={mode==='login'?'current-password':'new-password'}/></label>{error&&<div className="auth-error">{error}</div>}<button className="btn primary auth-submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':'Create account'}</button><button type="button" className="auth-switch" onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'New here? Create an account':'Already registered? Sign in'}</button><small className="auth-note"><ShieldCheck size={14}/> Firebase Authentication · Passwords handled by Firebase</small></form></div>;

  return <><div className="auth-session"><span>Signed in: {user.email}</span><input aria-label="Workspace ID" placeholder="Firestore workspace ID" value={tenantId} onChange={e=>{setTenantId(e.target.value);localStorage.setItem('narayan_tenant_id',e.target.value.trim())}}/><button onClick={()=>signOut(auth)}>Sign out</button></div>{tenantId.trim()?children:<div className="auth-screen"><div className="auth-card"><h2>Workspace ID required</h2><p>Enter the Firestore tenant ID where your account has an active membership.</p><input placeholder="Workspace ID" value={tenantId} onChange={e=>{setTenantId(e.target.value);localStorage.setItem('narayan_tenant_id',e.target.value.trim())}}/></div></div>}</>;
}
