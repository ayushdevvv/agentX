import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound, X } from 'lucide-react';
import { api } from '../api';

export default function AuthModal({ mode: initialMode = 'register', onClose, onAuthenticated }) {
  const [mode, setMode] = useState(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = mode === 'register'
        ? await api.post('/auth/register', { display_name: displayName.trim(), email: email.trim(), password })
        : await api.post('/auth/login', { email: email.trim(), password });
      onAuthenticated(result.user);
    } catch (err) {
      setError(err.message || 'Unable to complete account request.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="auth-close icon-button" onClick={onClose} aria-label="Close"><X size={18}/></button>
      <div className="auth-brand"><span className="brand-mark"><Sparkles size={18}/></span><span><strong>AgentX</strong><small>MERCHANT WORKSPACE</small></span></div>
      <div className="auth-intro">
        <div className="auth-shield"><ShieldCheck size={19}/></div>
        <div className="eyebrow">PRIVATE COMMERCE WORKSPACE</div>
        <h2 id="auth-title">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
        <p>{mode === 'register' ? 'Set up a private workspace for your catalogue, commercial policies and agent negotiations.' : 'Sign in to continue to your merchant workspace.'}</p>
      </div>
      <form onSubmit={submit} className="auth-form">
        {mode === 'register' && <label className="field"><span>Full name</span><div className="auth-input-wrap"><UserRound size={16}/><input autoComplete="name" required minLength={2} maxLength={100} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name"/></div></label>}
        <label className="field"><span>Work email</span><div className="auth-input-wrap"><Mail size={16}/><input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com"/></div></label>
        <label className="field"><span>Password</span><div className="auth-input-wrap"><LockKeyhole size={16}/><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={mode === 'register' ? 10 : 1} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 10 characters' : 'Your password'}/><button className="password-toggle" type="button" onClick={() => setShowPassword((x) => !x)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}</button></div></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create private workspace' : 'Sign in'}<ArrowRight size={15}/></button>
      </form>
      <div className="auth-switch">{mode === 'register' ? 'Already have an account?' : 'New to AgentX?'} <button type="button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}>{mode === 'register' ? 'Sign in' : 'Create account'}</button></div>
      <p className="auth-legal">By continuing, you agree to keep your store credentials and commercial data private. Use a unique password for this workspace.</p>
    </section>
  </div>;
}
