/* My orders — every shop order with its total, what has been paid and what is outstanding. */
import { Link } from 'react-router-dom';
import { useStore } from '../../data/store';
import { orderMoney } from '../../services';
import { FUL, bg, imgUrl } from '../../lib/domain';
import { fmtDate, money2 } from '../../lib/format';
import { Crumb, Loading } from '../../ui/kit';

export default function MyOrders() {
  const { orders, loading } = useStore();
  const due = orders.reduce((a, o) => a + orderMoney(o).outstanding, 0);
  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="between">
        <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/dashboard">Dashboard</Link> / My orders</Crumb><h1>My orders</h1>
          <p className="muted">{orders.length} order{orders.length === 1 ? '' : 's'}{due > 0 ? ` · ${money2(due)} outstanding` : ''}</p></div>
        <Link className="btn out" to="/shop" style={{ textDecoration: 'none' }}>Shop appliances</Link>
      </div>
      {loading.orders ? <Loading /> : orders.length ? (
        <div className="card pad0"><div className="tbl-wrap"><table className="t" data-testid="my-orders">
          <thead><tr><th>Order</th><th>Items</th><th>Delivery</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th></tr></thead>
          <tbody>{orders.map(o => {
            const m = orderMoney(o);
            return (
              <tr key={o.id} data-testid={`my-order-${o.orderNo}`}>
                <td className="tnum"><Link to={`/orders/${o.id}`}><strong>{o.orderNo}</strong></Link><span className="sub">{fmtDate(o.createdAt)}</span></td>
                <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><span className="photo" style={{ width: 48, flex: 'none', ...bg(imgUrl(o.items[0]?.imageKey)) }} />
                  <span className="small">{o.items.map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ')}</span></span></td>
                <td className="tnum">{m.delivery ? money2(m.delivery) : 'Free'}{m.installation > 0 && <span className="sub">+ {money2(m.installation)} installation</span>}</td>
                <td className="tnum"><strong>{money2(m.total)}</strong></td>
                <td className="tnum">{money2(m.paid)}</td>
                <td className="tnum">{m.outstanding > 0 ? <span className="pill warn">{money2(m.outstanding)}</span> : <span className="pill ok">$0.00</span>}</td>
                <td>{o.payment.status === 'paid' ? <span className="pill info">{FUL[o.fulfilment][0]}</span> : <span className="pill warn">Awaiting payment</span>}</td>
              </tr>
            );
          })}</tbody>
        </table></div></div>
      ) : <div className="card empty">No orders yet. <Link to="/shop">Browse the shop</Link>.</div>}
    </section>
  );
}
