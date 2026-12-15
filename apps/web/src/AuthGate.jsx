import React, { useEffect, useState } from 'react';
import { AudioLines, ShieldCheck } from 'lucide-react';
import { getSession, signIn, signOut, saveSession, refreshSession } from './lib/session.js';

const DEFAULT_TENANT = 'narayan-ai-voice-agent';

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantId, setTenantId] = useState(localStorage.getItem('narayan_tenant_id') || DEFAULT_TENANT);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let current = getSession();
        if (current?.refresh_token && current.expires_at && current.expires_at < Date.now() + 60_000) {
          current = await refreshSession(current.refresh_token);
          saveSession(current);
        }
        if (active) setSession(current);
      } catch {
        localStorage.removeItem('narayan_supabase_session');
        if (active) setSession(null);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const next = await signIn(email.trim(), password);
      saveSession(next);
      localStorage.setItem('narayan_tenant_id', tenantId.trim());
      setSession(next);
      setPassword('');
    } catch (err) {
      setError(err.message || 'Sign-in failed. Check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  const leave = () => {
    signOut();
    setSession(null);
  };

  if (!ready) return <div className="auth-screen"><div className="auth-card">Checking secure Supabase session…</div></div>;
  if (!session?.access_token) return <div className="auth-screen"><form className="auth-card" onSubmit={submit}>
    <div className="auth-brand"><AudioLines size={28}/><b>NARAYAN AI <span>VOICE</span></b></div>
    <h1>Welcome back</h1><p>Sign in to your secured Narayan AI workspace.</p>
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label>
    <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>
    <label>Workspace ID<input value={tenantId} onChange={e=>setTenantId(e.target.value)} required autoComplete="organization"/></label>
    {error&&<div className="auth-error">{error}</div>}
    <button className="btn primary auth-submit" disabled={busy}>{busy?'Signing in…':'Sign in securely'}</button>
    <small className="auth-note"><ShieldCheck size={14}/> Supabase Authentication · Workspace membership verified by API</small>
  </form></div>;

  return <><div className="auth-session"><span>Signed in: {session.user?.email || email}</span><input aria-label="Workspace ID" value={tenantId} onChange={e=>{setTenantId(e.target.value);localStorage.setItem('narayan_tenant_id',e.target.value.trim())}}/><button onClick={leave}>Sign out</button></div>{tenantId.trim()?children:<div className="auth-screen"><div className="auth-card"><h2>Workspace ID required</h2><p>Enter the workspace ID where your account has an active membership.</p><input value={tenantId} onChange={e=>setTenantId(e.target.value)}/></div></div>}</>;
}
