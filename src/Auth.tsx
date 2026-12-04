import { FormEvent, useState } from 'react';
import { Orbit } from 'lucide-react';
import { supabase } from './supabase';

export default function Auth() {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + import.meta.env.BASE_URL,
        });
        if (error) throw error;
        setMessage('If this email has an account, a password reset email has been requested.');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
        });
        if (error) throw error;
        setMessage(data.session ? 'Account created!' : 'Check your inbox to confirm your email, then sign in.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally { setBusy(false); }
  };

  if (!supabase) return <div className="auth-page"><div className="auth-card">
    <h2>PATHBOUND configuration required</h2>
    <p>Supabase connection variables are missing from the deployed build. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in GitHub Actions.</p>
  </div></div>;

  return <div className="auth-page"><div className="auth-card">
    <div className="brand"><Orbit size={30}/><div><strong>PATHBOUND</strong><small>YOUR HSR COMMAND CENTER</small></div></div>
    <h1>{mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset password'}</h1>
    <p>Sign in to sync your game accounts across devices.</p>
    <form onSubmit={submit} className="auth-form">
      <label htmlFor="auth-email">Email address</label>
      <input id="auth-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
      {mode !== 'reset' && <><label htmlFor="auth-password">Password</label>
      <input id="auth-password" type="password" minLength={mode === 'signup' ? 12 : undefined} autoComplete={mode==='login'?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <div className="notice" role="status">{message}</div>}
      <button className="primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode==='login'?'Sign in':mode==='signup'?'Create account':'Email reset link'}</button>
    </form>
    <div className="auth-switch">
      <button className="ghost" onClick={()=>{setMode(mode==='signup'?'login':'signup');setError('');setMessage('');}}>{mode==='signup'?'Already registered? Sign in':'Create an account'}</button>
      {mode!=='login' ? <button className="ghost" onClick={()=>{setMode('login');setError('');setMessage('');}}>Back to login</button> : <button className="ghost" onClick={()=>{setMode('reset');setError('');setMessage('');}}>Forgot password?</button>}
    </div>
  </div></div>;
}
