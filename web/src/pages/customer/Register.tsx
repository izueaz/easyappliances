/* F03 Create account */
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { makePhone } from '@core/contact';
import { firstName, validEmail } from '../../lib/format';
import { useAuth } from '../../data/auth';
import { Crumb, FieldError } from '../../ui/kit';
import { PhoneInput } from '../../ui/PhoneInput';
import { errorText, useToast } from '../../ui/toast';

type Field = 'first' | 'last' | 'email' | 'phone' | 'address' | 'suburb' | 'password';

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState({ type: 'residential' as 'residential' | 'commercial', first: '', last: '', email: '', iso: 'NZ', phone: '', address: '', suburb: '', password: '', terms: true, sms: true });
  const [e, setE] = useState<Partial<Record<Field | 'terms' | 'form', string>>>({});
  const [busy, setBusy] = useState(false);
  if (user && !busy) return <Navigate to="/dashboard" replace />;

  const set = (k: keyof typeof d) => (ev: { target: { value: string } }) => setD(x => ({ ...x, [k]: ev.target.value }));
  const fld = (k: Field, label: string, type = 'text', ac = '') => (
    <label className="f" htmlFor={`rg-${k}`}>{label}
      <input className="in" id={`rg-${k}`} type={type} autoComplete={ac || undefined} value={d[k]} onChange={set(k)} aria-invalid={!!e[k]} />
      <FieldError msg={e[k]} />
    </label>
  );

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const err: typeof e = {};
    if (!d.first.trim()) err.first = 'Enter your first name';
    if (!d.last.trim()) err.last = 'Enter your last name';
    if (!validEmail(d.email)) err.email = 'Enter a valid email address';
    const ph = makePhone(d.iso, d.phone);
    if (ph.error) err.phone = ph.error;
    if (!d.address.trim()) err.address = 'Enter the address where appliances are serviced';
    if (d.password.length < 6) err.password = 'Use at least 6 characters';
    if (!d.terms) err.terms = 'Please accept the terms to continue';
    setE(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      const name = `${d.first.trim()} ${d.last.trim()}`;
      await register({ email: d.email, password: d.password, name, phone: ph.phone ?? '', address: d.address, suburb: d.suburb, type: d.type, smsUpdates: d.sms });
      toast(`Welcome, ${firstName(name)} — check your inbox to verify your email`, 'mail');
      nav('/dashboard', { replace: true });
    } catch (x) { setE({ form: errorText(x) }); setBusy(false); }
  };

  return (
    <section className="wrap page">
      <form className="card stack" style={{ maxWidth: 640, margin: '0 auto' }} noValidate onSubmit={submit}>
        <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/">Home</Link> / Create account</Crumb><h1>Create your free account</h1>
          <p className="muted">Already have one? <Link to="/signin">Sign in</Link></p></div>
        <div className="seg" role="group" aria-label="Account type">{([['residential', 'Residential'], ['commercial', 'Commercial / business']] as const).map(([k, l]) => (
          <button key={k} type="button" className={d.type === k ? 'on' : ''} aria-pressed={d.type === k} onClick={() => setD(x => ({ ...x, type: k }))}>{l}</button>
        ))}</div>
        <div className="grid g2" style={{ gap: 12 }}>
          {fld('first', 'First name', 'text', 'given-name')}{fld('last', 'Last name', 'text', 'family-name')}
          {fld('email', 'Email address', 'email', 'email')}
          <PhoneInput id="rg-phone" iso={d.iso} number={d.phone} onChange={(iso, phone) => setD(x => ({ ...x, iso, phone }))} error={e.phone} />
        </div>
        <div className="grid g2" style={{ gap: 12 }}>{fld('address', 'Service address', 'text', 'street-address')}{fld('suburb', 'Suburb')}</div>
        {fld('password', 'Choose a password', 'password', 'new-password')}
        {([['terms', 'I agree to the Terms of Service and Privacy Policy'], ['sms', 'Send me job updates on my phone (mobile app & SMS when available)']] as const).map(([k, l]) => (
          <label key={k} className="row" style={{ gap: 10, fontWeight: 400 }}>
            <input type="checkbox" checked={d[k]} onChange={ev => setD(x => ({ ...x, [k]: ev.target.checked }))} style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} /> {l}
          </label>
        ))}
        <FieldError msg={e.terms} /><FieldError msg={e.form} />
        <button className="btn pri block" type="submit" disabled={busy}>{busy ? 'Creating your account…' : 'Create account'}</button>
      </form>
    </section>
  );
}
