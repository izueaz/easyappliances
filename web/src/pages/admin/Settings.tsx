/* B11 Settings — business profile (admin only), users & roles, connected services. */
import { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import type { BusinessSettings } from '@shared/types';
import { db } from '../../lib/firebase';
import { useAuth } from '../../data/auth';
import { useStore } from '../../data/store';
import { BACKEND_MODE, USE_EMULATOR, cloudinary, emailjs, stripeLinks } from '../../lib/env';
import { Avatar, FieldError, IBox, PageHead } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import type { IconName } from '../../ui/Icon';

const TEXT: Array<[keyof BusinessSettings, string]> = [['name', 'Business name'], ['gst', 'GST number'], ['phone', 'Phone'], ['email', 'Support email'], ['address', 'Address'], ['hours', 'Opening hours']];
const NUM: Array<[keyof BusinessSettings, string]> = [['callOutFee', 'Call-out fee ($)'], ['installationFee', 'Installation fee ($)'], ['freeDeliveryOver', 'Free delivery over ($)'], ['expressDelivery', 'Express delivery ($)']];

export default function Settings() {
  const { settings, technicians } = useStore();
  const { role, name, user } = useAuth();
  const toast = useToast();
  const admin = role === 'admin';
  const [d, setD] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState('');
  const form = d ?? Object.fromEntries([...TEXT, ...NUM].map(([k]) => [k, String(settings[k] ?? '')]));

  const save = async () => {
    const num = (k: string) => parseFloat(String(form[k]).replace(/[^0-9.]/g, ''));
    for (const [k, l] of NUM) if (!(num(k) >= 0)) return setError(`Enter a number for ${l}.`);
    setError('');
    try {
      await setDoc(doc(db, 'settings/business'), { ...Object.fromEntries(TEXT.map(([k]) => [k, String(form[k]).trim()])), ...Object.fromEntries(NUM.map(([k]) => [k, num(k)])) } as unknown as BusinessSettings);
      setD(null); toast('Settings saved');
    } catch (e) { setError(errorText(e)); }
  };

  const INT: Array<[IconName, string, string, string, string]> = [
    ['shield', 'Firebase', 'Auth · Firestore · Hosting', USE_EMULATOR ? 'Local emulator' : `Live · ${BACKEND_MODE} plan`, USE_EMULATOR ? 'warn' : 'ok'],
    ['image', 'Cloudinary', 'Repair photo uploads', cloudinary.cloudName ? 'Connected' : USE_EMULATOR ? 'Local demo copies' : 'Not configured', cloudinary.cloudName ? 'ok' : 'warn'],
    ['mail', 'EmailJS', 'Customer email notifications', emailjs.publicKey ? 'Connected' : 'Not configured (logged only)', emailjs.publicKey ? 'ok' : 'warn'],
    ['cart', 'Stripe', 'Payment Links · test mode', stripeLinks.repair && stripeLinks.shop ? 'Links configured' : USE_EMULATOR ? 'Local demo checkout' : 'Not configured', stripeLinks.repair && stripeLinks.shop ? 'ok' : 'warn'],
    ['bell', 'In-app alerts', 'Real-time Firestore listeners', 'Active', 'ok'],
    ['message', 'SMS & push', 'Twilio / FCM via Cloud Functions', BACKEND_MODE === 'blaze' ? 'Enabled' : 'Needs Blaze plan', BACKEND_MODE === 'blaze' ? 'ok' : ''],
  ];

  return (
    <>
      <PageHead title="Settings" sub="Business profile, users & roles, and connected services" />
      <div className="stack" style={{ gap: 20 }}>
        <form className="card stack" noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
          <div className="between"><h3>Business profile</h3>{admin ? <button className="btn pri" type="submit" disabled={!d}>Save changes</button> : <span className="pill">Only an administrator can change these</span>}</div>
          <fieldset disabled={!admin} style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <div className="grid g2" style={{ gap: 12 }}>{TEXT.map(([k, l]) => <label key={k} className="f" htmlFor={`st-${k}`}>{l}<input className="in" id={`st-${k}`} value={form[k]} onChange={e => setD({ ...form, [k]: e.target.value })} /></label>)}</div>
            <div className="grid g4" style={{ gap: 12 }}>{NUM.map(([k, l]) => <label key={k} className="f" htmlFor={`st-${k}`}>{l}<input className="in" id={`st-${k}`} inputMode="decimal" value={form[k]} onChange={e => setD({ ...form, [k]: e.target.value })} /></label>)}</div>
          </fieldset>
          <FieldError msg={error} />
        </form>
        <div className="card pad0">
          <div className="card-h"><div><h3>Users &amp; roles</h3><span className="small muted">Roles are Firebase Auth custom claims (admin, staff, technician, customer), enforced by the Firestore rules.</span></div></div>
          <div className="tbl-wrap"><table className="t"><thead><tr><th>User</th><th>Role</th><th>Access</th></tr></thead><tbody>
            <tr><td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={name} size={32} /><span><strong>{name}</strong><span className="sub">{user?.email} (you)</span></span></span></td><td><span className="pill info">{role === 'admin' ? 'Admin' : 'Office staff'}</span></td><td className="muted">{role === 'admin' ? 'Everything, including settings' : 'Requests, schedule, customers, shop'}</td></tr>
            {technicians.map(t => <tr key={t.id}><td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={t.name} size={32} /><strong>{t.name}</strong></span></td><td><span className="pill">Technician</span></td><td className="muted">Own jobs: status, parts, notes (web /tech now, Android app next)</td></tr>)}
          </tbody></table></div>
          <div className="stack-sm" style={{ padding: '16px 24px', borderTop: '1px solid var(--line-soft)' }}>
            <strong className="small">Change someone’s role</strong>
            <span className="small muted">{BACKEND_MODE === 'spark'
              ? 'On the free plan roles are set from a trusted computer (never from the browser). Ask the system owner to run:'
              : 'Use the setUserRole function, or run:'}</span>
            <code className="small" style={{ background: 'var(--bg)', padding: '8px 12px', borderRadius: 8 }}>npm run set-role -- person@example.com staff --yes</code>
            <span className="small muted">Roles: customer · technician · staff · admin. The person must sign out and in again.</span>
          </div>
        </div>
        <div className="card stack"><h3>Connected services</h3>
          <div className="grid g3">{INT.map(([i, n, x, st, k]) => <div key={n} className="card flat stack-sm" style={{ padding: 16 }}><div className="between"><IBox icon={i} /><span className={`pill ${k}`}>{st}</span></div><strong>{n}</strong><span className="small muted">{x}</span></div>)}</div>
        </div>
      </div>
    </>
  );
}
