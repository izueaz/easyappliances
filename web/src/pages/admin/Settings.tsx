/* B11 Settings — business profile (admin only), users & roles, connected services. */
import { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import type { BusinessSettings } from '@shared/types';
import { db } from '../../lib/firebase';
import { useAuth } from '../../data/auth';
import { useStore } from '../../data/store';
import { BACKEND_MODE, USE_EMULATOR, cloudinary, emailjs, stripeLinks } from '../../lib/env';
import { FieldError, IBox, PageHead } from '../../ui/kit';
import { ChangeLogin } from '../../ui/ChangeLogin';
import { UsersCard } from './UsersCard';
import { errorText, useToast } from '../../ui/toast';
import type { IconName } from '../../ui/Icon';

const TEXT: Array<[keyof BusinessSettings, string]> = [['name', 'Business name'], ['gst', 'GST number'], ['phone', 'Phone'], ['email', 'Support email'], ['address', 'Address'], ['hours', 'Opening hours']];
const NUM: Array<[keyof BusinessSettings, string]> = [['callOutFee', 'Call-out fee ($)'], ['installationFee', 'Installation fee ($)'], ['freeDeliveryOver', 'Free delivery over ($)'], ['expressDelivery', 'Express delivery ($)']];

export default function Settings() {
  const { settings } = useStore();
  const { role } = useAuth();
  const toast = useToast();
  const admin = role === 'admin';
  const [d, setD] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState('');
  const form = d ?? { ...Object.fromEntries([...TEXT, ...NUM].map(([k]) => [k, String(settings[k] ?? '')])), androidAppUrl: settings.androidAppUrl ?? '', iosAppUrl: settings.iosAppUrl ?? '' };

  const save = async () => {
    const num = (k: string) => parseFloat(String(form[k]).replace(/[^0-9.]/g, ''));
    for (const [k, l] of NUM) if (!(num(k) >= 0)) return setError(`Enter a number for ${l}.`);
    const appUrl = String(form.androidAppUrl ?? '').trim();
    const iosUrl = String(form.iosAppUrl ?? '').trim();
    if (appUrl && !/^https:\/\/[^\s<>"]+$/.test(appUrl)) return setError('The Android app link must be a web address starting with https://');
    if (iosUrl && !/^https:\/\/[^\s<>"]+$/.test(iosUrl)) return setError('The iPhone app link must be a web address starting with https://');
    setError('');
    try {
      await setDoc(doc(db, 'settings/business'), { ...Object.fromEntries(TEXT.map(([k]) => [k, String(form[k]).trim()])), ...Object.fromEntries(NUM.map(([k]) => [k, num(k)])), androidAppUrl: appUrl, iosAppUrl: iosUrl } as unknown as BusinessSettings);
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
            <label className="f" htmlFor="st-androidAppUrl">Android app download link
              <input className="in" id="st-androidAppUrl" inputMode="url" placeholder="https://…" value={form.androidAppUrl} onChange={e => setD({ ...form, androidAppUrl: e.target.value })} />
              <span className="small muted">Android phones that scan the QR code (<a href="/app" target="_blank" rel="noreferrer">/app</a>) are sent here. Paste the latest build’s install link; the printed QR code never changes.</span>
            </label>
            <label className="f" htmlFor="st-iosAppUrl">iPhone app download link
              <input className="in" id="st-iosAppUrl" inputMode="url" placeholder="https://…" value={form.iosAppUrl} onChange={e => setD({ ...form, iosAppUrl: e.target.value })} />
              <span className="small muted">iPhones that scan the QR code are sent here. Paste the App Store link — or leave it blank to show the website option.</span>
            </label>
          </fieldset>
          <FieldError msg={error} />
        </form>
        <UsersCard />
        <div className="card stack-sm">
          <h3>Roles, new accounts and locked-out users</h3>
          <span className="small muted">Roles are Firebase Auth custom claims (admin, staff, technician, customer), enforced by the Firestore rules.
            They can only be set from a trusted computer with the admin script — never from a browser.</span>
          <code className="small" style={{ background: 'var(--bg)', padding: '8px 12px', borderRadius: 8 }}>npm run user -- create person@example.com --name "Full Name" --yes{'\n'}npm run set-role -- person@example.com staff --yes</code>
          <span className="small muted">Locked out? 1) the person uses “Forgot password?” · 2) you click “Send password reset email” above ·
            3) wrong or lost email address: the owner runs <code>npm run user -- update old@x.nz --email new@x.nz --yes</code> ·
            4) to block someone, switch their account off above.</span>
        </div>
        <ChangeLogin />
        <div className="card stack"><h3>Connected services</h3>
          <div className="grid g3">{INT.map(([i, n, x, st, k]) => <div key={n} className="card flat stack-sm" style={{ padding: 16 }}><div className="between"><IBox icon={i} /><span className={`pill ${k}`}>{st}</span></div><strong>{n}</strong><span className="small muted">{x}</span></div>)}</div>
        </div>
      </div>
    </>
  );
}
