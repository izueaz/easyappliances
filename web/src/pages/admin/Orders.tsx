/* B08 Shop orders */
import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { FULFILMENT_NEXT, TEMPLATES } from '@shared/constants';
import { db } from '../../lib/firebase';
import { nowNZ } from '../../lib/time';
import { useStore } from '../../data/store';
import { markPaid, notifyUser } from '../../services';
import { BACKEND_MODE } from '../../lib/env';
import { FUL, bg, imgUrl } from '../../lib/domain';
import { fmtDate, fmtDT, money, money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { FulBadge, Kpi, Loading, PageHead } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

const FLOW = ['new', 'packed', 'out_for_delivery', 'delivered'] as const;

export default function Orders() {
  const { orders, loading } = useStore();
  const toast = useToast();
  const [selId, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState('');
  const sel = orders.find(o => o.id === selId) ?? orders.find(o => o.payment.status === 'pending') ?? orders.find(o => o.fulfilment === 'new') ?? orders[0];
  const week = orders.filter(o => new Date(o.createdAt).getTime() > Date.now() - 7 * 864e5);
  const pending = orders.filter(o => o.payment.status === 'pending');

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); toast(done); } catch (e) { toast(errorText(e), 'shield'); } finally { setBusy(false); }
  };
  const advance = (id: string) => run(async () => {
    const o = orders.find(x => x.id === id)!; const nx = FULFILMENT_NEXT[o.fulfilment]; if (!nx) return;
    await updateDoc(doc(db, 'orders', id), { fulfilment: nx, updatedAt: nowNZ() });
    await notifyUser({ customerId: o.customerId, orderNo: o.orderNo, template: 'order_update', text: TEMPLATES.order_update(o.orderNo, FUL[nx][0].toLowerCase()) });
  }, 'Order updated — customer notified');

  return (
    <>
      <PageHead title="Shop orders" sub={`${pending.length} awaiting payment confirmation · ${orders.filter(o => o.payment.status === 'paid' && o.fulfilment === 'new').length} paid and awaiting dispatch`} />
      <div className="stack" style={{ gap: 20 }}>
        <div className="grid g4">
          <Kpi icon="cart" label="Orders · 7 days" value={week.length} />
          <Kpi icon="chart" label="Paid revenue · 7 days" value={money(week.filter(o => o.payment.status === 'paid').reduce((a, o) => a + o.total, 0))} />
          <Kpi icon="clock" label="Payment to confirm" value={pending.length} tone={pending.length ? 'warn' : ''} delta={pending.length ? 'Check the Stripe dashboard' : ''} />
          <Kpi icon="check" label="Delivered" value={orders.filter(o => o.fulfilment === 'delivered').length} />
        </div>
        <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
          <div className="card pad0"><div className="tbl-wrap"><table className="t"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Fulfilment</th></tr></thead><tbody>
            {loading.orders ? <tr><td colSpan={6}><Loading /></td></tr> : orders.map(o => (
              <tr key={o.id} className={`click ${sel?.id === o.id ? 'sel' : ''}`} onClick={() => { setSel(o.id); setReceived(''); }} data-testid={`order-${o.orderNo}`}>
                <td className="tnum"><strong>{o.orderNo}</strong><span className="sub">{fmtDate(o.createdAt)}</span></td>
                <td><strong>{o.customerName}</strong><span className="sub">{o.deliveryOption === 'collect' ? 'Click & collect' : o.deliveryOption === 'express' ? 'Express' : 'Standard'}</span></td>
                <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><span className="photo" style={{ width: 48, flex: 'none', ...bg(imgUrl(o.items[0]?.imageKey)) }} /><span className="small">{o.items.map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')}</span></span></td>
                <td className="tnum">{money2(o.total)}</td>
                <td><span className={`pill ${o.payment.status === 'paid' ? 'ok' : o.payment.status === 'pending' ? 'warn' : 'bad'}`}>{o.payment.status[0].toUpperCase() + o.payment.status.slice(1)}</span></td>
                <td><FulBadge status={o.fulfilment} /></td>
              </tr>
            ))}
            {!loading.orders && !orders.length && <tr><td colSpan={6} className="empty">No orders yet.</td></tr>}
          </tbody></table></div></div>
          {sel && (
            <div className="card stack-sm panel">
              <span className="over" style={{ color: 'var(--primary)' }}>Order {sel.orderNo}</span>
              <div className="between"><h3>{sel.customerName}</h3><FulBadge status={sel.fulfilment} /></div>
              <span className="small muted">Placed {fmtDT(sel.createdAt)} · Stripe {sel.payment.mode ?? ''} · {sel.payment.status}</span>
              {sel.items.map(i => <div key={i.productId} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><span className="photo" style={{ width: 64, flex: 'none', ...bg(imgUrl(i.imageKey)) }} /><span className="small" style={{ flex: 1 }}>{i.name} × {i.qty}</span><strong className="small">{money2(i.price * i.qty)}</strong></div>)}
              <hr className="divider" />
              {([['Subtotal', sel.subtotal], ['Delivery', sel.delivery], ['Installation', sel.installation]] as const).map(([l, v]) => <div key={l} className="between small"><span className="muted">{l}</span><span className="tnum">{v ? money2(v) : '—'}</span></div>)}
              <div className="between"><strong>Total</strong><strong className="tnum">{money2(sel.total)}</strong></div>
              {sel.payment.amountPaid != null && <div className="between"><span className="muted">Paid amount</span><strong className="tnum">{money2(sel.payment.amountPaid)}</strong></div>}
              {sel.payment.amountPaid != null && sel.total - sel.payment.amountPaid > 0.005 && <div className="between small"><span className="muted">Balance due</span><span className="pill warn">{money2(sel.total - sel.payment.amountPaid)}</span></div>}
              <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 12 }}><span className="small muted">Deliver to</span><br /><strong className="small">{sel.address}</strong></div>
              {sel.payment.status === 'pending' ? (
                <>
                  <div className="banner warn"><Icon name="clock" size={18} /> {BACKEND_MODE === 'spark' ? `Find payment ${sel.orderNo} (${money2(sel.total)}) in the Stripe dashboard before confirming. Prices were set by the customer’s browser — check them against the catalogue.` : 'Waiting for the Stripe webhook.'}</div>
                  {BACKEND_MODE === 'spark' && <>
                    <label className="f" htmlFor="order-received">Amount received (from the Stripe dashboard)
                      <input className="in" id="order-received" inputMode="decimal" placeholder={`${sel.total}`} value={received} onChange={e => setReceived(e.target.value)} />
                    </label>
                    <button className="btn pri block" disabled={busy} onClick={() => run(() => markPaid({ kind: 'order', id: sel.id, amount: parseFloat(received.replace(/[^0-9.]/g, '')) || sel.total }).then(() => setReceived('')), 'Payment recorded — stock updated, customer notified')}>Record payment received</button>
                  </>}
                </>
              ) : (
                <>
                  {FLOW.map((k, i) => { const done = FLOW.indexOf(sel.fulfilment) >= i; return <div key={k} className="row small" style={{ gap: 10 }}><span className={`tl-dot ${done ? 'done' : ''}`} style={{ width: 22, height: 22 }}><Icon name="check" size={12} /></span>{k === 'new' ? 'Payment received' : FUL[k][0]}</div>; })}
                  {FULFILMENT_NEXT[sel.fulfilment]
                    ? <button className="btn pri block" disabled={busy || sel.payment.status !== 'paid'} onClick={() => advance(sel.id)}>Mark as {FUL[FULFILMENT_NEXT[sel.fulfilment]!][0].toLowerCase()}</button>
                    : <span className="pill ok" style={{ alignSelf: 'flex-start' }}>Order complete</span>}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
