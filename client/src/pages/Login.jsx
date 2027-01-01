// Sign in, password-reset request and change password.
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Alert, Btn, FormField, Input, Loading, useToast } from '../components/ui.jsx';
import ThemeSwitch from '../components/ThemeSwitch.jsx';
import { auth } from '../api/index.js';
import { useAction, useAuth } from '../api/hooks.jsx';
import { PASSWORD_HINT, validatePasswordChange } from '../../../shared/validate.js';

// The frame shared by the three sign-in screens: teal panel with the seal, near-white panel with the form.
const Frame = ({ children }) => (
  <div className="login-wrap">
    <div className="login-theme"><ThemeSwitch /></div>
    <main className="login-box">
      <div className="login-brand">
        <img src="./plm-seal.webp" alt="Seal of Pamantasan ng Lungsod ng Maynila" />
        <p>Pamantasan ng Lungsod ng Maynila</p>
        <h1>Research Management System</h1>
      </div>
      <div className="login-card">{children}</div>
    </main>
    <p style={{ marginTop: 20, fontSize: 14, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6 }}>
      For assistance, contact the Research Office at research@plm.edu.ph<br /><Link to="/privacy" style={{ fontWeight: 700 }}>Privacy Notice</Link>
    </p>
  </div>
);

export function Login() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  const [busy, run] = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(() => (sessionStorage.getItem('plm-idle') ? 'You were signed out after a period of inactivity. Please sign in again.' : ''));
  useEffect(() => { sessionStorage.removeItem('plm-idle'); }, []);

  if (loading) return <Frame><Loading rows={3} /></Frame>;
  if (user) return <Navigate to={loc.state?.from || '/dashboard'} replace />;

  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!email.trim()) er.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) er.email = 'Enter a valid email address.';
    if (!password) er.password = 'Password is required.';
    setErrors(er); setFormError('');
    if (Object.keys(er).length) return;
    run(async () => { try { await auth.login(email, password); } catch (err) { setFormError(err.message); } }); // signing in redirects by itself
  };

  return (
    <Frame>
        <h2>Sign in</h2>
        <p className="lead">Use your university credentials to access the system.</p>

        <form onSubmit={submit} noValidate>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <FormField label="Email address" required error={errors.email}><Input value={email} onChange={setEmail} type="email" placeholder="yourname@plm.edu.ph" error={errors.email} autoComplete="username" /></FormField>
            <FormField label="Password" required error={errors.password}><Input value={password} onChange={setPassword} type="password" placeholder="Enter your password" error={errors.password} autoComplete="current-password" /></FormField>
            {formError && <Alert title={formError} />}
            <Btn type="submit" size="lg" busy={busy} style={{ justifyContent: 'center', width: '100%' }}>Sign In</Btn>
            <Link to="/forgot-password" style={{ fontSize: 14, fontWeight: 700, textAlign: 'center' }}>Forgot your password?</Link>
          </div>
        </form>
    </Frame>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, run] = useAction();
  const submit = (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr('Enter the email address of your account.'); return; }
    setErr('');
    run(async () => { try { await auth.forgot(email); setSent(true); } catch (x) { setErr(x.message); } }); // same message whether or not the account exists
  };
  return (
    <Frame>
        <h2>Reset your password</h2>
        {sent ? (
          <>
            <div role="status" style={{ background: 'var(--soft)', borderRadius: 'var(--radius-field)', padding: '12px 14px', margin: '16px 0', fontSize: 14, lineHeight: 1.5 }}>
              If <strong>{email.trim()}</strong> belongs to an active account, the Research Office has been notified and will issue a temporary password.
            </div>
            <Btn to="/login" variant="secondary" style={{ width: '100%', justifyContent: 'center' }}>Back to sign in</Btn>
          </>
        ) : (
          <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 12 }}>
            <p className="lead">Enter your university email. A Research Office administrator will reset your password.</p>
            <FormField label="Email address" required error={err}><Input value={email} onChange={setEmail} type="email" placeholder="yourname@plm.edu.ph" error={err} /></FormField>
            <Btn type="submit" size="lg" busy={busy} style={{ justifyContent: 'center' }}>Request reset</Btn>
            <Link to="/login" style={{ fontSize: 14, fontWeight: 700, textAlign: 'center' }}>Back to sign in</Link>
          </form>
        )}
    </Frame>
  );
}

// Required after a new account or a password reset; also opened from the user menu.
// The three password fields and their checks. Used here for a temporary password and on the Profile page.
export function PasswordForm({ must, onDone, children }) {
  const toast = useToast();
  const [busy, run] = useAction();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const field = (key, label, extra) => (
    <FormField label={label} required error={errors[key]} hint={extra.hint}><Input type="password" value={f[key]} onChange={(v) => setF((p) => ({ ...p, [key]: v }))} error={errors[key]} autoComplete={extra.autoComplete} /></FormField>
  );
  const submit = (e) => {
    e.preventDefault();
    const er = validatePasswordChange(f);
    setErrors(er);
    if (Object.keys(er).length) return;
    run(async () => {
      try { await auth.changePassword({ current: f.current, next: f.next }); toast('Password changed.', 'success'); setF({ current: '', next: '', confirm: '' }); onDone?.(); } catch (err) { setErrors(err.errors || {}); if (!err.errors) toast(err.message, 'error'); }
    });
  };
  return (
    <form className="password-form" onSubmit={submit} noValidate>
      {field('current', must ? 'Temporary password' : 'Current password', { autoComplete: 'current-password' })}
      {field('next', 'New password', { autoComplete: 'new-password', hint: PASSWORD_HINT })}
      {field('confirm', 'Type the new password again', { autoComplete: 'new-password' })}
      <Btn type="submit" size={must ? 'lg' : undefined} busy={busy} style={must ? { justifyContent: 'center', width: '100%' } : { alignSelf: 'flex-start' }}>{must ? 'Save and continue' : 'Change password'}</Btn>
      {children}
    </form>
  );
}

// Only for people who signed in with a temporary password. Everyone else changes it on the Profile page.
export function ChangePassword() {
  const { user, loading } = useAuth();
  const [done, setDone] = useState(false);
  if (loading) return <Frame><Loading rows={3} /></Frame>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={done ? '/dashboard' : '/profile'} replace />; // `done` waits for the refreshed account
  return (
    <Frame>
      <h2>Set your own password</h2>
      <p className="lead">You signed in with a temporary password. Choose your own password to continue.</p>
      <PasswordForm must onDone={() => setDone(true)}>
        <button type="button" onClick={() => auth.logout()} style={{ background: 'none', border: 'none', color: 'var(--link)', textDecoration: 'underline', cursor: 'pointer', fontSize: 14, fontWeight: 700 }}>Sign out</button>
      </PasswordForm>
    </Frame>
  );
}
