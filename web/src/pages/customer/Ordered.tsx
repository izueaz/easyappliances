/* Order confirmation / status — reached from the dashboard or after paying. */
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../../data/store';
import { paidSummary } from '../../services';
import { FUL, bg, imgUrl } from '../../lib/domain';
import { fmtDT, money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Loading } from '../../ui/kit';

export default function Ordered() {
  const { id } = useParams();
  const { orders, loading } = useStore();
  const o = orders.find(x => x.id === id);
  if (!o) return <section className="wrap page">{loading.orders ? <Loading /> : <div className="card empty">Order not found. <Link to="/dashboard">Back to your dashboard</Link></div>}</section>;
  const paid = o.payment.status === 'paid';
  const received = paidSummary(o.total, o.payment.amountPaid);   // what Stripe actually received
  return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 720, margin: '0 auto', alignItems: 'center', textAlign: 'center', padding: '48px 32px' }}>
      <span className="av" style={{ width: 84, height: 84, background: paid ? 'var(--ok)' : 'var(--warn)' }}><Icon name={paid ? 'check' : 'clock'} size={40} /></span>
      <h1>{paid ? 'Order confirmed!' : 'Order placed — awaiting payment'}</h1>
      <p className="muted">{paid ? 'Your payment has been received. You’ll get updates as your order is packed and delivered.'
        : 'If you’ve completed payment on Stripe, our office will confirm it shortly and start packing. If not, you can pay from the link we emailed you or contact us.'}</p>
      <span className="pill info" style={{ fontSize: 15, padding: '8px 18px' }} data-testid="order-number">Order <strong>{o.orderNo}</strong> · {money2(o.total)}</span>
      <div className="stack-sm" style={{ width: '100%', textAlign: 'left' }}>{o.items.map(i => (
        <div key={i.productId} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><span className="photo" style={{ width: 72, flex: 'none', ...bg(imgUrl(i.imageKey)) }} /><span style={{ flex: 1 }}>{i.name} × {i.qty}</span><strong>{money2(i.price * i.qty)}</strong></div>
      ))}</div>
      <div className="stack-sm" style={{ width: '100%', textAlign: 'left' }}>
        <div className="between small"><span className="muted">Placed</span><span>{fmtDT(o.createdAt)}</span></div>
        <div className="between small"><span className="muted">Payment</span><span className={`pill ${paid ? 'ok' : 'warn'}`}>{paid ? 'Paid' : 'Pending'}</span></div>
        {received && <div className="between small"><span className="muted">Paid amount</span><strong data-testid="paid-amount">{money2(received.paid)}</strong></div>}
        {received && received.balance > 0 && <div className="between small"><span className="muted">Balance due</span><span className="pill warn">{money2(received.balance)}</span></div>}
        <div className="between small"><span className="muted">Delivery</span><span>{FUL[o.fulfilment][0]} · {o.address}</span></div>
      </div>
      <div className="row"><Link className="btn pri" to="/dashboard" style={{ textDecoration: 'none' }}>Go to my dashboard</Link><Link className="btn out" to="/shop" style={{ textDecoration: 'none' }}>Keep shopping</Link></div>
    </div></section>
  );
}
