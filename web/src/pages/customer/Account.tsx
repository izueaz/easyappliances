/* F12 Account settings */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import type { NotifyPrefs } from '@shared/types';
import { makePhone, splitPhone } from '@core/contact';
import { auth, db } from '../../lib/firebase';
import { useAuth } from '../../data/auth';
import { useStore } from '../../data/store';
import { CH } from '../../lib/domain';
import { Avatar, Crumb, FieldError, IBox, Loading, Toggle } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import { NOTIFY_CHANNELS } from './Book';
import { ChangeLogin } from '../../ui/ChangeLogin';
import { PhoneInput } from '../../ui/PhoneInput';

export default function Account() {
  const { me, meLoading } = useStore();
  const { signOut } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState<{ name: string; iso: string; phone: string; address: string; suburb: string; postcode: string; prefs: NotifyPrefs } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (meLoading) return <section className="wrap page"><Loading /></section>;
  if (!me) return <section className="wrap page"><div className="card empty">Account settings are for customers. <Link to="/signin">Sign in</Link>.</div></section>;
  const saved = splitPhone(me.phone);
  const form = d ?? { name: me.name, iso: saved.iso, phone: saved.number, address: me.address, suburb: me.suburb, postcode: me.postcode ?? '', prefs: { ...me.prefs } };
  const set = (patch: Partial<typeof form>) => setD({ ...form, ...patch });

  const save = async () => {
    setError('');
    if (!form.name.trim()) return setError('Enter your name.');
    const ph = makePhone(form.iso, form.phone);
    if (ph.error) return setError(`${ph.error}, so the technician can reach you.`);
    setBusy(true);
    try {
      await updateDoc(doc(db, 'customers', me.id), { name: form.name.trim(), phone: ph.phone, address: form.address.trim(), suburb: form.suburb.trim(), postcode: form.postcode.trim(), prefs: form.prefs });
      if (auth.currentUser && auth.currentUser.displayName !== form.name.trim()) await updateProfile(auth.currentUser, { displayName: form.name.trim() });
      setD(null); toast('Changes saved');
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="stack-sm" style={{ gap: 4 }}><Crumb>My account / Settings</Crumb><h1>Account settings</h1><p className="muted">Manage your profile, address and how we keep you updated.</p></div>
      <div className="split">
        <div className="stack" style={{ gap: 24 }}>
          <div className="card stack">
            <div className="row" style={{ gap: 16 }}><Avatar name={me.name} size={64} soft /><div><h3>{me.name}</h3>
              <span className="small muted">{me.type === 'commercial' ? 'Commercial' : 'Residential'} customer since {new Date(me.since).toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })}</span></div></div>
            <div className="grid g2" style={{ gap: 12 }}>
              <PhoneInput id="ac-phone" iso={form.iso} number={form.phone} onChange={(iso, phone) => set({ iso, phone })} />
              {([['name', 'Full name', 'name'], ['address', 'Service address', 'street-address'], ['suburb', 'Suburb', ''], ['postcode', 'Postcode', 'postal-code']] as const).map(([k, l, ac]) => (
                <label key={k} className="f" htmlFor={`ac-${k}`}>{l}<input className="in" id={`ac-${k}`} autoComplete={ac || undefined} value={form[k]} onChange={e => set({ [k]: e.target.value })} /></label>
              ))}
              <label className="f" htmlFor="ac-email">Email<input className="in" id="ac-email" value={me.email} readOnly aria-describedby="ac-email-note" /><span id="ac-email-note" className="sub">Your sign-in email — change it below.</span></label>
            </div>
          </div>
          <div className="card pad0"><div className="card-h"><div><h3>Notification preferences</h3><span className="small muted">Choose how we keep you updated about jobs and orders. In-app updates are always on.</span></div></div>
            {NOTIFY_CHANNELS.map(([k, l, , note]) => (
              <div key={k} className="between" style={{ padding: '14px 24px', borderTop: '1px solid var(--line-soft)' }}>
                <span className="row" style={{ gap: 12 }}><IBox icon={CH[k][1]} size={32} /><span><strong>{l}</strong><br /><span className="small muted">{k === 'email' ? me.email : k === 'sms' ? form.phone : 'Android app alerts'}{note ? ` · ${note}` : ''}</span></span></span>
                <Toggle on={form.prefs[k]} label={l} onChange={v => set({ prefs: { ...form.prefs, [k]: v } })} />
              </div>
            ))}
          </div>
          <FieldError msg={error} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn out" onClick={async () => { await signOut(); toast('Signed out'); nav('/'); }}>Sign out</button>
            <button className="btn pri" onClick={save} disabled={busy || !d}>{busy ? 'Saving…' : 'Save changes'}</button>
          </div>
          <ChangeLogin />
        </div>
        <div className="card stack-sm panel"><h3>Your data</h3><p className="small muted">Your profile is shared only with Easy Appliances staff. Technicians see the name, phone and address on jobs assigned to them. Photos you upload are used only to diagnose your appliance.</p></div>
      </div>
    </section>
  );
}
