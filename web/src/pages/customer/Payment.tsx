/**
 * /payment-complete — set this as the Payment Link's "after payment" redirect in the Stripe dashboard.
 * /pay/demo        — emulator-only stand-in for a Stripe Payment Link (no Stripe account needed locally).
 */
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { USE_EMULATOR } from '../../lib/env';
import { money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';

export function PaymentComplete() {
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
