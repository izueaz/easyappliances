/* Order confirmation / status — reached from My orders, the dashboard or after paying. */
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../../data/store';
import { orderMoney } from '../../services';
import { FUL, bg, imgUrl } from '../../lib/domain';
import { fmtDT, money2 } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Loading } from '../../ui/kit';

const DELIVERY: Record<string, string> = { standard: 'Standard delivery', express: 'Express delivery', collect: 'Click & collect' };

export default function Ordered() {
  const { id } = useParams();
  const { orders, loading } = useStore();
  const o = orders.find(x => x.id === id);
  if (!o) return <section className="wrap page">{loading.orders ? <Loading /> : <div className="card empty">Order not found. <Link to="/orders">See all my orders</Link></div>}</section>;
  const paid = o.payment.status === 'paid';
  const m = orderMoney(o);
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

      <div className="stack-sm" style={{ width: '100%', textAlign: 'left' }} data-testid="order-money">
        <hr className="divider" />
        <div className="between small"><span className="muted">Subtotal</span><span className="tnum">{money2(m.subtotal)}</span></div>
        <div className="between small"><span className="muted">{DELIVERY[o.deliveryOption] ?? 'Delivery'}</span><span className="tnum">{m.delivery ? money2(m.delivery) : 'Free'}</span></div>
        {m.installation > 0 && <div className="between small"><span className="muted">Installation</span><span className="tnum">{money2(m.installation)}</span></div>}
        <div className="between"><strong>Total</strong><strong className="tnum">{money2(m.total)}</strong></div>
        <div className="between small"><span className="muted">Paid</span><strong className="tnum" data-testid="paid-amount">{money2(m.paid)}</strong></div>
        <div className="between small"><span className="muted">Outstanding</span>
          {m.outstanding > 0 ? <span className="pill warn tnum" data-testid="outstanding">{money2(m.outstanding)}</span> : <span className="pill ok" data-testid="outstanding">$0.00</span>}</div>
        <hr className="divider" />
        <div className="between small"><span className="muted">Placed</span><span>{fmtDT(o.createdAt)}</span></div>
        <div className="between small"><span className="muted">Payment</span><span className={`pill ${paid ? 'ok' : 'warn'}`}>{paid ? 'Paid' : 'Pending'}</span></div>
        <div className="between small"><span className="muted">Delivery status</span><span className="pill info">{FUL[o.fulfilment][0]}</span></div>
        <div className="between small"><span className="muted">{o.deliveryOption === 'collect' ? 'Collect from' : 'Deliver to'}</span><span style={{ textAlign: 'right' }}>{o.address}</span></div>
      </div>
      <div className="row"><Link className="btn pri" to="/orders" style={{ textDecoration: 'none' }}>All my orders</Link><Link className="btn out" to="/shop" style={{ textDecoration: 'none' }}>Keep shopping</Link></div>
    </div></section>
  );
}
