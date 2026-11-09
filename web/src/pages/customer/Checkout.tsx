/* F11 Cart & checkout — the order is priced again from Firestore by createPayment(); this page only previews. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../data/auth';
import { useCart } from '../../data/cart';
import { useStore } from '../../data/store';
import { createPayment } from '../../services';
import { BACKEND_MODE } from '../../lib/env';
import { bg, productImg } from '../../lib/domain';
import { makePhone, splitPhone } from '@core/contact';
import { money, money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Crumb, FieldError, IBox, Stepper } from '../../ui/kit';
import { PhoneInput } from '../../ui/PhoneInput';
import { errorText, useToast } from '../../ui/toast';

type Option = 'standard' | 'express' | 'collect';

export default function Checkout() {
  const { me, products, settings: st } = useStore();
  const { user, role, verified } = useAuth();
  const cart = useCart();
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState<{ name: string; iso: string; phone: string; address: string; suburb: string; postcode: string; option: Option; install: boolean } | null>(null);
  const [e, setE] = useState<{ name?: string; phone?: string; address?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const saved = splitPhone(me?.phone);
  const form = d ?? { name: me?.name ?? '', iso: saved.iso, phone: saved.number, address: me?.address ?? '', suburb: me?.suburb ?? '', postcode: me?.postcode ?? '', option: 'standard' as Option, install: false };
  const set = (patch: Partial<typeof form>) => setD({ ...form, ...patch });

  const lines = cart.lines.map(l => ({ ...l, p: products.find(p => p.id === l.productId) })).filter(l => l.p);
  if (!lines.length) return (
    <section className="wrap page"><div className="card empty stack" style={{ alignItems: 'center' }}><IBox icon="cart" size={56} /><h2>Your cart is empty</h2>
      <p className="muted">Browse new and certified refurbished appliances.</p><Link className="btn pri" to="/shop" style={{ textDecoration: 'none' }}>Go to the shop</Link></div></section>
  );
  const sub = lines.reduce((a, l) => a + l.qty * l.p!.price, 0);
  const del = form.option === 'express' ? st.expressDelivery : form.option === 'standard' && sub < st.freeDeliveryOver ? 29 : 0;
  const inst = form.install ? st.installationFee : 0;
  const total = sub + del + inst;
  const canOrder = !!user && role === 'customer' && verified;

  const place = async () => {
    const err: typeof e = {};
    if (!form.name.trim()) err.name = 'Enter the name for delivery';
    const ph = makePhone(form.iso, form.phone);
    if (ph.error) err.phone = ph.error;
    if (form.option !== 'collect' && !form.address.trim()) err.address = 'Enter a delivery address';
    setE(err);
    if (Object.keys(err).length) return;
    for (const l of lines) if (l.qty > l.p!.stock) return toast(`Only ${l.p!.stock} ${l.p!.name} left — update your cart`, 'package');
    setBusy(true);
    try {
      const start = await createPayment({
        kind: 'order', items: lines.map(l => ({ productId: l.productId, qty: l.qty })), deliveryOption: form.option, installation: form.install,
        address: `${form.address}, ${form.suburb} ${form.postcode}`.trim(),
      });
      cart.clear();
      if (start.type === 'redirect') { window.location.assign(start.url); return; }
      nav(`/orders/${start.orderId}`);
    } catch (x) { setE({ form: errorText(x) }); setBusy(false); }
  };

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/">Home</Link> / <Link to="/shop">Shop</Link> / Checkout</Crumb><h1>Checkout</h1>
        <p className="muted">Secure checkout — payment is processed by Stripe{BACKEND_MODE === 'spark' ? ' (test mode)' : ''}. Card details never touch our servers.</p></div>
      <Stepper steps={['Cart', 'Delivery & payment', 'Confirmation']} active={1} />
      <div className="split">
        <form className="stack" style={{ gap: 24 }} noValidate onSubmit={ev => { ev.preventDefault(); void place(); }}>
          <div className="card stack"><h3>Delivery details</h3>
            <div className="grid g2" style={{ gap: 12 }}>
              <label className="f" htmlFor="co-name">Full name<input className="in" id="co-name" autoComplete="name" value={form.name} onChange={ev => set({ name: ev.target.value })} /><FieldError msg={e.name} /></label>
              <PhoneInput id="co-phone" iso={form.iso} number={form.phone} onChange={(iso, phone) => set({ iso, phone })} error={e.phone} />
            </div>
            <label className="f" htmlFor="co-address">Delivery address<input className="in" id="co-address" autoComplete="street-address" value={form.address} onChange={ev => set({ address: ev.target.value })} /><FieldError msg={e.address} /></label>
            <div className="grid g2" style={{ gap: 12 }}>
              <label className="f" htmlFor="co-suburb">Suburb<input className="in" id="co-suburb" value={form.suburb} onChange={ev => set({ suburb: ev.target.value })} /></label>
              <label className="f" htmlFor="co-postcode">Postcode<input className="in" id="co-postcode" inputMode="numeric" autoComplete="postal-code" value={form.postcode} onChange={ev => set({ postcode: ev.target.value })} /></label>
            </div>
            <strong className="small">Delivery option</strong>
            <div className="grid g3" style={{ gap: 10 }}>{([['standard', 'Standard', '3–5 working days', sub >= st.freeDeliveryOver ? 'Free' : '$29'], ['express', 'Express', 'Next working day', money(st.expressDelivery)], ['collect', 'Click & collect', 'Penrose warehouse', 'Free']] as const).map(([k, t, x, pr]) => (
              <button key={k} type="button" className={`slot ${form.option === k ? 'on' : ''}`} aria-pressed={form.option === k} onClick={() => set({ option: k })}>
                <div style={{ flex: 1 }}><strong className="small">{t}</strong><br /><span className="small muted">{x}</span></div><strong className="small">{pr}</strong></button>
            ))}</div>
            <label className="row" style={{ gap: 12, background: 'var(--bg)', borderRadius: 12, padding: 14, fontWeight: 400, flexWrap: 'nowrap' }}>
              <input type="checkbox" checked={form.install} onChange={ev => set({ install: ev.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} />
              <span style={{ flex: 1 }}><strong>Professional installation &amp; removal of old appliance</strong><br /><span className="small muted">Our technician connects, levels and tests your appliance</span></span>
              <strong>{money2(st.installationFee)}</strong></label>
          </div>
          <div className="card stack"><h3>Payment</h3>
            <div className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon="shield" /><span className="small">When you place the order you’ll be taken to Stripe’s secure payment page (card, Apple Pay or Google Pay). {BACKEND_MODE === 'spark' && 'Our office confirms your payment and then packs your order.'}</span></div>
            {BACKEND_MODE === 'spark' && <div className="banner info"><Icon name="shield" size={18} /> Test mode: use card 4242 4242 4242 4242, any future expiry and any CVC. No real money is taken.</div>}
          </div>
        </form>
        <div className="card stack panel"><h3>Order summary</h3>
          {lines.map(l => (
            <div key={l.productId} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}>
              <span className="photo" style={{ width: 72, flex: 'none', ...bg(productImg(l.p)) }} />
              <div style={{ flex: 1, minWidth: 0 }}><strong className="small">{l.p!.name}</strong>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} aria-label={`Decrease ${l.p!.name}`} onClick={() => cart.setQty(l.productId, l.qty - 1)}><Icon name="minus" size={14} /></button>
                  <span className="small tnum">{l.qty}</span>
                  <button className="icon-btn" style={{ width: 28, height: 28 }} aria-label={`Increase ${l.p!.name}`} onClick={() => { if (l.qty < l.p!.stock) cart.setQty(l.productId, l.qty + 1); else toast(`Only ${l.p!.stock} in stock`, 'package'); }}><Icon name="plus" size={14} /></button>
                </div></div>
              <strong className="small tnum">{money2(l.qty * l.p!.price)}</strong>
            </div>
          ))}
          <hr className="divider" />
          <div className="between"><span className="muted">Subtotal</span><span className="tnum">{money2(sub)}</span></div>
          <div className="between"><span className="muted">Delivery</span><span className="tnum">{del ? money2(del) : 'Free'}</span></div>
          <div className="between"><span className="muted">Installation</span><span className="tnum">{inst ? money2(inst) : '—'}</span></div>
          <hr className="divider" />
          <div className="between"><h3>Total</h3><strong className="tnum" style={{ fontSize: 24 }}>{money2(total)}</strong></div>
          <span className="small muted">Includes GST of {money2(total * 3 / 23)}</span>
          {!user && <div className="banner warn"><Icon name="user" size={18} /> <span>Please <Link to="/signin" state={{ next: '/checkout' }}>sign in</Link> to place your order.</span></div>}
          {user && role !== 'customer' && <div className="banner warn"><Icon name="user" size={18} /> Staff accounts can’t place shop orders.</div>}
          {user && role === 'customer' && !verified && <div className="banner warn"><Icon name="mail" size={18} /> Verify your email (see the message at the top of the page) to place your order.</div>}
          <FieldError msg={e.form} />
          <button className="btn pri block" onClick={place} disabled={!canOrder || busy}>{busy ? 'Processing…' : `Place order · ${money2(total)}`}</button>
        </div>
      </div>
    </section>
  );
}
