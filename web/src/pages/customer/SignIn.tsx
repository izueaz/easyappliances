/* F02 Sign in — one form for customers, office staff and technicians; the account's role decides where it lands. */
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { USE_EMULATOR } from '../../lib/env';
import { validEmail } from '../../lib/format';
import { isStaffRole, useAuth } from '../../data/auth';
import { Icon } from '../../ui/Icon';
import { FieldError } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import type { Role } from '@shared/types';

const DEMO: Array<[string, string]> = [
  ['Customer · Sarah', 'sarah.m@gmail.com'], ['Customer · Ben', 'ben@cartercafe.co.nz'],
  ['Office staff · Mere', 'mere@easyappliances.test'], ['Technician · James', 'james@easyappliances.test'], ['Admin', 'admin@easyappliances.test'],
];

export const homeFor = (role: Role | null) => (isStaffRole(role) ? '/admin' : role === 'technician' ? '/tech' : '/dashboard');

export default function SignIn() {
  const { user, role, signIn, blocked } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  // `?next=/admin&email=…` comes from the phone app's "Open the admin console" (the app can't share its sign-in).
  const query = new URLSearchParams(loc.search);
  const qNext = query.get('next');
  const next = (loc.state as { next?: string } | null)?.next ?? (qNext?.startsWith('/') && !qNext.startsWith('//') ? qNext : undefined);
  const [email, setEmail] = useState(() => query.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  /** Only follow 
ext into the area the account's role may open. */
  const target = (r: Role) => (next && (isStaffRole(r) ? next.startsWith('/admin') : r === 'technician' ? next.startsWith('/tech') : !next.startsWith('/admin') && !next.startsWith('/tech')) ? next : homeFor(r));

  if (user && role && !busy) return <Navigate to={target(role)} replace />;

  const go = async (em: string, pw: string) => {
    setError('');
    if (!validEmail(em)) return setError('Enter the email address you signed up with.');
    if (!pw) return setError('Enter your password.');
    setBusy(true);
    try {
      const r = await signIn(em, pw);
      toast('Signed in');
      nav(target(r), { replace: true });
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void go(email, password); };

  return (
    <section className="wrap page"><div className="grid g2" style={{ alignItems: 'stretch', gap: 0, maxWidth: 1040, margin: '0 auto' }}>
      <div className="card" style={{ background: 'var(--primary)', color: '#fff', border: 0, borderRadius: 'var(--r) 0 0 var(--r)', display: 'flex', flexDirection: 'column', gap: 20, justifyContent: 'center' }}>
        <h2 style={{ color: '#fff' }}>Your appliances, back in action — faster.</h2>
        <p style={{ color: '#C5DBFE' }}>One account for booking repairs, tracking technicians and shopping appliances.</p>
        {['Log faults 24/7 with up to 10 photos', 'Real-time job tracking & notifications', 'Secure online payments', 'Repairs and shopping in one place'].map(t => (
          <div key={t} className="row" style={{ gap: 10 }}><span className="av" style={{ width: 24, height: 24, background: '#C5DBFE', color: '#23447F' }}><Icon name="check" size={14} /></span>{t}</div>
        ))}
      </div>
      <form className="card stack" style={{ borderRadius: '0 var(--r) var(--r) 0' }} noValidate onSubmit={submit}>
        <div className="stack-sm" style={{ gap: 4 }}><h2>Sign in</h2><p className="muted">Customers, office staff and technicians all sign in here.</p></div>
        <label className="f" htmlFor="si-email">Email address
          <input className="in" id="si-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        <label className="f" htmlFor="si-pw">Password
          <input className="in" id="si-pw" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        <FieldError msg={error || blocked} />
        <button className="btn pri block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="between small"><Link to="/forgot-password" state={{ email: email.trim() }}>Forgot password?</Link>
          <span className="muted">New here? <Link to="/register">Create an account</Link></span></div>
        {USE_EMULATOR && (
          <div className="stack-sm"><span className="small muted">Emulator demo accounts (password Passw0rd!):</span>
            <div className="row" style={{ gap: 6 }}>{DEMO.map(([label, em]) => (
              <button key={em} type="button" className="chip" onClick={() => { setEmail(em); setPassword('Passw0rd!'); void go(em, 'Passw0rd!'); }}>{label}</button>
            ))}</div></div>
        )}
        <div className="row small muted" style={{ gap: 6 }}><Icon name="shield" size={14} /> Secured by Firebase Authentication</div>
      </form>
    </div></section>
  );
}
