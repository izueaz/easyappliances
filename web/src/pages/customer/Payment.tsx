/**
 * /payment-complete — set this as the Payment Link's "after payment" redirect in the Stripe dashboard.
 * /app-pay          — the Android app opens Stripe through this page (in a Chrome tab). It remembers, in this tab only,
 *                     that the payment came from the app, so /payment-complete can send the customer back into the app.
 * /pay/demo         — emulator-only stand-in for a Stripe Payment Link (no Stripe account needed locally).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { USE_EMULATOR } from '../../lib/env';
import { money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';

const APP_RETURN_KEY = 'ea.appReturn';
const APP_RETURN_URL = 'easyappliances://payment-complete';
const STRIPE_HOSTS = ['buy.stripe.com', 'checkout.stripe.com'];
interface AppReturn { kind: 'job' | 'deposit' | 'order'; id: string; ref: string }

/** Only Stripe pages may be opened (no open redirect), and only well-formed references are passed back to the app. */
function readAppPay(q: URLSearchParams): { to: string; ret: AppReturn } | null {
  const to = q.get('to') ?? '';
  try {
    const u = new URL(to);
    if (u.protocol !== 'https:' || !STRIPE_HOSTS.includes(u.hostname)) return null;
  } catch { return null; }
  const kind = q.get('kind'), id = q.get('id') ?? '', ref = q.get('ref') ?? '';
  if (kind !== 'job' && kind !== 'deposit' && kind !== 'order') return null;
  if (!/^[A-Za-z0-9]{1,40}$/.test(id) || !/^[A-Z]{2}-\d{1,8}(-DEPOSIT)?$/.test(ref)) return null;
  return { to, ret: { kind, id, ref } };
}

export function AppPay() {
  const [q] = useSearchParams();
  const pay = useMemo(() => readAppPay(q), [q]);
  useEffect(() => {
    if (!pay) return;
    try { sessionStorage.setItem(APP_RETURN_KEY, JSON.stringify(pay.ret)); } catch { /* the customer can still tap "Return to the app" */ }
    window.location.replace(pay.to);
  }, [pay]);
  return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
      {pay ? <><h2>Opening secure payment…</h2><p className="muted">Taking you to Stripe’s payment page.</p></>
        : <><h2>This payment link isn’t valid</h2><p className="muted">Go back to the Easy Appliances app and tap Pay again.</p></>}
    </div></section>
  );
}

export function PaymentComplete() {
  // Opened from the app (see AppPay): hand the customer straight back to the app's own confirmation screen.
  const [appUrl] = useState(() => {
    try {
      const raw = sessionStorage.getItem(APP_RETURN_KEY);
      if (!raw) return '';
      const r = JSON.parse(raw) as AppReturn;
      return `${APP_RETURN_URL}?kind=${encodeURIComponent(r.kind)}&id=${encodeURIComponent(r.id)}&ref=${encodeURIComponent(r.ref)}`;
    } catch { return ''; }
  });
  useEffect(() => {
    if (!appUrl) return;
    try { sessionStorage.removeItem(APP_RETURN_KEY); } catch { /* ignore */ }
    window.location.href = appUrl;
  }, [appUrl]);

  if (appUrl) return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 640, margin: '0 auto', alignItems: 'center', textAlign: 'center', padding: '48px 32px' }}>
      <span className="av" style={{ width: 84, height: 84, background: 'var(--ok)' }}><Icon name="check" size={40} /></span>
      <h1>Thanks — payment sent</h1>
      <p className="muted">Returning you to the Easy Appliances app…</p>
      <a className="btn pri" href={appUrl} style={{ textDecoration: 'none' }}>Return to the app</a>
    </div></section>
  );
  return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 640, margin: '0 auto', alignItems: 'center', textAlign: 'center', padding: '48px 32px' }}>
      <span className="av" style={{ width: 84, height: 84, background: 'var(--ok)' }}><Icon name="check" size={40} /></span>
      <h1>Thanks — payment sent</h1>
      <p className="muted">Stripe has your payment. Our office confirms it in your account (usually within one business day) and you’ll get a notification when it’s done.</p>
      <Link className="btn pri" to="/dashboard" style={{ textDecoration: 'none' }}>Go to my dashboard</Link>
    </div></section>
  );
}

export function PayDemo() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  if (!USE_EMULATOR) return <section className="wrap page"><div className="card empty">Not available.</div></section>;
  const ref = q.get('client_reference_id') ?? '—';
  const amount = Number(q.get('amount') ?? 0);
  return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 520, margin: '0 auto' }}>
      <div className="demo-note"><strong>Local demo checkout.</strong> No Stripe Payment Link is configured (VITE_STRIPE_LINK_{q.get('kind') === 'shop' ? 'SHOP' : 'REPAIR'}), so this page stands in for Stripe. In production the customer pays on Stripe’s own page.</div>
      <h2>Pay Easy Appliances</h2>
      <div className="between"><span className="muted">Reference</span><strong data-testid="pay-ref">{ref}</strong></div>
      <div className="between"><span className="muted">Amount</span><strong>{money2(amount)}</strong></div>
      <div className="between"><span className="muted">Email</span><span>{q.get('prefilled_email') ?? '—'}</span></div>
      <label className="f">Card number<input className="in tnum" defaultValue="4242 4242 4242 4242" readOnly /></label>
      <button className="btn pri block" onClick={() => nav('/payment-complete')}>Pay {money2(amount)} (test)</button>
    </div></section>
  );
}
