import React, { useEffect, useState } from 'react';
import { AudioLines, ShieldCheck } from 'lucide-react';
import {
  getSession, signIn, signOut, saveSession, refreshSession,
  requestPasswordReset, setNewPassword, sessionFromRecoveryHash,
} from './lib/session.js';

const DEFAULT_TENANT = 'narayan-ai-voice-agent';

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPasswordValue] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tenantId, setTenantId] = useState(localStorage.getItem('narayan_tenant_id') || DEFAULT_TENANT);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [screen, setScreen] = useState('login');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const recoverySession = sessionFromRecoveryHash();
        if (recoverySession) {
          if (active) {
            setSession(recoverySession);
            setScreen('reset');
          }
          return;
        }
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
    setBusy(true); setError(''); setNotice('');
    try {
      const next = await signIn(email.trim(), password);
      saveSession(next);
      localStorage.setItem('narayan_tenant_id', tenantId.trim());
      setSession(next); setPassword('');
    } catch (err) {
      setError(err.message || 'Sign-in failed. Check your email and password.');
    } finally { setBusy(false); }
  };

  const sendReset = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await requestPasswordReset(email.trim());
      setNotice('If this email belongs to an account, Supabase will send a password recovery link. Open the newest email only once.');
    } catch (err) { setError(err.message || 'Could not send recovery email.'); }
    finally { setBusy(false); }
  };

  const saveNewPassword = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    if (newPassword.length < 8) { setError('Password must be at least 8 characters.'); setBusy(false); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); setBusy(false); return; }
    try {
      const current = getSession();
      if (!current?.access_token) throw new Error('Recovery session is missing or expired. Request a fresh recovery email.');
      const user = await setNewPassword(newPassword, current.access_token);
      const updated = saveSession({ ...current, user: user?.id ? user : current.user });
      setSession(updated); setScreen('login'); setPassword(''); setNewPasswordValue(''); setConfirmPassword('');
      signOut(); setSession(null);
      setNotice('Password updated successfully. Sign in with your new password.');
    } catch (err) { setError(err.message || 'Password update failed.'); }
    finally { setBusy(false); }
  };

  const leave = () => { signOut(); setSession(null); };

  if (!ready) return <div className="auth-screen"><div className="auth-card">Checking secure Supabase session…</div></div>;

  if (screen === 'reset') return <div className="auth-screen"><form className="auth-card" onSubmit={saveNewPassword}>
    <div className="auth-brand"><AudioLines size={28}/><b>NARAYAN AI <span>VOICE</span></b></div>
    <h1>Set a new password</h1><p>Choose a new password for your Narayan AI account.</p>
    <label>New password<input type="password" value={newPassword} onChange={e=>setNewPasswordValue(e.target.value)} required minLength={8} autoComplete="new-password"/></label>
    <label>Confirm new password<input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required minLength={8} autoComplete="new-password"/></label>
    {error&&<div className="auth-error">{error}</div>}
    <button className="btn primary auth-submit" disabled={busy}>{busy?'Updating…':'Update password'}</button>
    <small className="auth-note"><ShieldCheck size={14}/> Secure password update through Supabase Auth</small>
  </form></div>;

  if (!session?.access_token) return <div className="auth-screen"><form className="auth-card" onSubmit={screen === 'recover' ? sendReset : submit}>
    <div className="auth-brand"><AudioLines size={28}/><b>NARAYAN AI <span>VOICE</span></b></div>
    <h1>{screen === 'recover' ? 'Recover your account' : 'Welcome back'}</h1>
    <p>{screen === 'recover' ? 'We will send a password recovery link to your email.' : 'Sign in to your secured Narayan AI workspace.'}</p>
    <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label>
    {screen === 'login' && <>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>
      <label>Workspace ID<input value={tenantId} onChange={e=>setTenantId(e.target.value)} required autoComplete="organization"/></label>
    </>}
    {error&&<div className="auth-error">{error}</div>}
    {notice&&<div className="formhint">{notice}</div>}
    <button className="btn primary auth-submit" disabled={busy}>{busy?(screen === 'recover'?'Sending…':'Signing in…'):(screen === 'recover'?'Send recovery link':'Sign in securely')}</button>
    <button type="button" className="textbtn" onClick={()=>{setScreen(screen === 'recover'?'login':'recover');setError('');setNotice('');}}> {screen === 'recover'?'Back to sign in':'Forgot password?'}</button>
    <small className="auth-note"><ShieldCheck size={14}/> Supabase Authentication · Workspace membership verified by API</small>
  </form></div>;

  return <><div className="auth-session"><span>Signed in: {session.user?.email || email}</span><input aria-label="Workspace ID" value={tenantId} onChange={e=>{setTenantId(e.target.value);localStorage.setItem('narayan_tenant_id',e.target.value.trim())}}/><button onClick={leave}>Sign out</button></div>{tenantId.trim()?children:<div className="auth-screen"><div className="auth-card"><h2>Workspace ID required</h2><p>Enter the workspace ID where your account has an active membership.</p><input value={tenantId} onChange={e=>setTenantId(e.target.value)}/></div></div>}</>;
}
