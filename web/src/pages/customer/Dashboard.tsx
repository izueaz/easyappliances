/* F04 Customer dashboard */
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../data/store';
import { markAlertRead } from '../../services';
import { APPL_ICON, CH, OPEN, bg, groupMsgs, imgUrl, jobTotal } from '../../lib/domain';
import { ago, fmtDate, firstName, money2 } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon, type IconName } from '../../ui/Icon';
import { FulBadge, IBox, Loading, StatusBadge } from '../../ui/kit';
import type { Job } from '@shared/types';

const progress = (j: Job) => { const order = ['new', 'assigned', 'in_progress', 'completed']; return j.status === 'awaiting_parts' ? 2 : order.indexOf(j.status); };

export default function Dashboard() {
  const { me, meLoading, jobs, orders, messages, loading } = useStore();
  const nav = useNavigate();
  const { hash } = useLocation();
  useEffect(() => { if (hash === '#notifications') document.getElementById('notifications')?.scrollIntoView(); }, [hash]);
  if (meLoading) return <section className="wrap page"><Loading /></section>;
  if (!me) return <section className="wrap page"><div className="card empty">We couldn’t find your customer profile. <Link to="/account">Complete your details</Link>.</div></section>;

  const active = jobs.filter(OPEN);
  const done = jobs.filter(j => j.status === 'completed');
  const next = active.filter(j => j.confirmedSlot).sort((a, b) => a.confirmedSlot!.date.localeCompare(b.confirmedSlot!.date))[0];
  const notes = groupMsgs(messages).slice(0, 6);
  const unread = messages.filter(m => m.channel === 'inapp' && m.read === false);
  const tiles: Array<[IconName, string, string, string, boolean?]> = [
    ['plus', 'Book a repair', 'Log a new fault in about 2 minutes', '/book', true],
    ['clock', 'Track a job', `${active.length} job${active.length === 1 ? '' : 's'} currently active`, '/track'],
    ['cart', 'Shop appliances', 'New & certified refurbished', '/shop'],
    ['user', 'Account settings', 'Profile, address & notifications', '/account'],
  ];

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div className="stack-sm" style={{ gap: 4 }}><span className="small muted">My account</span><h1>Kia ora, {firstName(me.name)}</h1>
          <p className="muted">You have {active.length} active job{active.length === 1 ? '' : 's'}{next ? ` and an appointment on ${dayLabel(next.confirmedSlot!.date)}` : ''}.</p></div>
        <Link className="btn pri" to="/book" style={{ textDecoration: 'none' }}><Icon name="plus" size={18} /> Book a repair</Link>
      </div>

      <div className="grid g4">{tiles.map(([i, t, d, to, on]) => (
        <Link key={t} className="card stack-sm" to={to} style={{ textAlign: 'left', padding: 20, textDecoration: 'none', color: on ? '#fff' : 'var(--ink)', ...(on ? { background: 'var(--primary)', borderColor: 'var(--primary)' } : {}) }}>
          {on ? <span className="ibox" style={{ width: 44, height: 44, background: 'var(--primary-dark)', color: '#fff' }}><Icon name={i} size={22} /></span> : <IBox icon={i} size={44} />}
          <h3 style={on ? { color: '#fff' } : undefined}>{t}</h3><span className="small" style={{ color: on ? '#C5DBFE' : 'var(--ink-2)', fontWeight: 400 }}>{d}</span>
        </Link>
      ))}</div>

      <div className="split">
        <div className="stack" style={{ gap: 24 }}>
          <div className="card pad0"><div className="card-h"><h3>Active jobs</h3></div>
            {loading.jobs ? <Loading /> : active.length ? active.map(j => (
              <div key={j.id} className="row" style={{ padding: '16px 24px', borderTop: '1px solid var(--line-soft)', flexWrap: 'nowrap' }}>
                <IBox icon={APPL_ICON(j.appliance)} size={48} />
                <div className="stack-sm" style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <div className="row" style={{ gap: 8 }}><strong>{j.appliance} — {j.fault.split(/[.—]/)[0].slice(0, 48)}</strong><StatusBadge status={j.status} /></div>
                  <span className="small muted">Job {j.jobNo || 'pending'} · {j.brand} {j.model} · {j.technicianName ?? 'Awaiting technician'}</span>
                  <div className="bar" style={{ maxWidth: 420 }}><i style={{ width: `${(progress(j) + 1) * 25}%` }} /></div>
                </div>
                <Link className="btn out sm" to={`/track/${j.id}`} style={{ textDecoration: 'none' }}>Track</Link>
              </div>
            )) : <div className="empty">No active jobs. <Link to="/book">Book a repair</Link> when something needs fixing.</div>}
          </div>
          <div className="card pad0"><div className="card-h"><div><h3>Service history</h3><span className="small muted">Completed repairs</span></div></div>
            <div className="tbl-wrap"><table className="t"><thead><tr><th>Job</th><th>Appliance</th><th>Completed</th><th>Technician</th><th>Total</th><th>Status</th></tr></thead><tbody>
              {done.length ? done.map(j => (
                <tr key={j.id} className="click" onClick={() => nav(`/track/${j.id}`)}>
                  <td className="tnum">{j.jobNo}</td><td><strong>{j.appliance}</strong><span className="sub">{j.brand}</span></td>
                  <td>{fmtDate(j.updatedAt)}</td><td>{j.technicianName ?? '—'}</td><td className="tnum">{money2(jobTotal(j))}</td>
                  <td>{j.payment?.status === 'paid' ? <span className="pill ok">Paid</span> : <StatusBadge status={j.status} />}</td>
                </tr>
              )) : <tr><td colSpan={6} className="empty">Completed repairs will appear here with their invoices.</td></tr>}
            </tbody></table></div>
          </div>
        </div>

        <div className="stack" style={{ gap: 24 }}>
          <div className="card stack-sm"><h3>Next appointment</h3>
            {next ? (
              <>
                <div className="row" style={{ gap: 16, flexWrap: 'nowrap' }}>
                  <div style={{ background: 'var(--primary)', color: '#fff', borderRadius: 12, padding: '10px 16px', textAlign: 'center' }}>
                    <div className="over" style={{ color: '#C5DBFE' }}>{new Date(next.confirmedSlot!.date + 'T12:00').toLocaleDateString('en-NZ', { weekday: 'short' })}</div>
                    <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{new Date(next.confirmedSlot!.date + 'T12:00').getDate()}</div>
                    <div className="over" style={{ color: '#C5DBFE' }}>{new Date(next.confirmedSlot!.date + 'T12:00').toLocaleDateString('en-NZ', { month: 'short' })}</div>
                  </div>
                  <div className="stack-sm" style={{ gap: 2 }}><strong>{next.confirmedSlot!.window}</strong>
                    <span className="muted small">{next.technicianName ?? 'Technician TBC'} · {next.appliance}</span>
                    <span className="muted small">{next.address}, {next.suburb}</span></div>
                </div>
                <Link className="btn pri block" to={`/track/${next.id}`} style={{ textDecoration: 'none' }}>Track live</Link>
              </>
            ) : <p className="muted small">No confirmed appointments yet. We confirm one of your preferred times after you book.</p>}
          </div>
          <div className="card stack-sm" id="notifications">
            <div className="between"><h3>Notifications</h3>
              {unread.length > 0 && <button className="linkish small" onClick={() => unread.forEach(m => void markAlertRead(m.id))}>Mark {unread.length} as read</button>}</div>
            {notes.length ? notes.map(n => (
              <div key={n.id} className={`row alert-row ${n.read === false ? 'unread' : ''}`} style={{ gap: 10, flexWrap: 'nowrap', padding: 4 }}>
                <IBox icon={CH[n.channel]?.[1] ?? 'bell'} size={32} /><span style={{ flex: 1, minWidth: 0 }} className="small">{n.text}</span>
                <span className="small muted" style={{ whiteSpace: 'nowrap' }}>{ago(n.at)}</span>
              </div>
            )) : <p className="muted small">Updates about your jobs and orders appear here.</p>}
          </div>
          <div className="card stack-sm"><div className="between"><h3>Recent orders</h3>{orders.length > 0 && <Link to="/orders" className="small">See all orders ›</Link>}</div>
            {orders.length ? orders.slice(0, 3).map(o => (
              <Link key={o.id} to={`/orders/${o.id}`} className="row" style={{ gap: 10, flexWrap: 'nowrap', textDecoration: 'none', color: 'inherit', fontWeight: 400 }}>
                <span className="photo" style={{ width: 56, flex: 'none', ...bg(imgUrl(o.items[0]?.imageKey)) }} />
                <div style={{ flex: 1, minWidth: 0 }}><strong>{o.orderNo}</strong><span className="sub">{o.items.map(i => i.name).join(', ')} · {money2(o.total)}</span></div>
                {o.payment.status === 'paid' ? <FulBadge status={o.fulfilment} /> : <span className="pill warn">Payment pending</span>}
              </Link>
            )) : <p className="muted small">No orders yet. <Link to="/shop">Browse the shop</Link>.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
