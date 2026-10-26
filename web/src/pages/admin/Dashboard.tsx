/* B01 Operations dashboard */
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../../data/store';
import { CH, OPEN, TSTAT, fmtMinutes, responseTimes } from '../../lib/domain';
import { ago, money, today, ymd } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Avatar, IBox, Kpi, Loading, PageHead, StatusBadge } from '../../ui/kit';

export default function AdminDashboard() {
  const { jobs, technicians, orders, messages, loading } = useStore();
  const nav = useNavigate();
  const open = jobs.filter(OPEN);
  const newJobs = jobs.filter(j => j.status === 'new');
  const td = today();
  const todays = jobs.filter(j => j.confirmedSlot?.date === td && j.status !== 'cancelled');
  const resp = responseTimes(jobs);
  const avg = resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : null;
  const weekAgo = Date.now() - 7 * 864e5;
  const rev = orders.filter(o => new Date(o.createdAt).getTime() > weekAgo && o.payment.status === 'paid').reduce((a, o) => a + o.total, 0);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return ymd(d); });
  const created = days.map(d => jobs.filter(j => String(j.createdAt).slice(0, 10) === d).length);
  const mx = Math.max(1, ...created);

  return (
    <>
      <PageHead title="Operations dashboard"
        sub={`${new Date().toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${open.length} open requests · ${technicians.filter(t => t.status !== 'off').length} technicians on shift`}
        actions={<Link className="btn pri" to="/admin/requests" style={{ textDecoration: 'none' }}><Icon name="clipboard" size={18} /> Review requests</Link>} />
      <div className="stack" style={{ gap: 24 }}>
        <div className="grid g4">
          <Kpi icon="clipboard" label="Open requests" value={open.length} delta={`${newJobs.length} new awaiting assignment`} tone={newJobs.length ? 'warn' : ''} />
          <Kpi icon="calendar" label="Jobs scheduled today" value={todays.length} delta={`${new Set(todays.map(j => j.technicianId).filter(Boolean)).size} technicians on the road`} />
          <Kpi icon="clock" label="Avg. first response" value={fmtMinutes(avg)} delta="vs 24–48 h by email before the portal" tone="ok" />
          <Kpi icon="cart" label="Shop revenue · 7 days" value={money(rev)} delta={`${orders.filter(o => o.fulfilment === 'new').length} orders awaiting dispatch`} />
        </div>

        <div className="card pad0">
          <div className="card-h"><div><h3 style={{ color: '#8FB3FF' }}>Incoming service requests</h3><span className="small muted">Newest first · click a row to open the job</span></div>
            <Link className="btn out sm" to="/admin/requests" style={{ textDecoration: 'none' }}>View all</Link></div>
          <div className="tbl-wrap"><table className="t"><thead><tr><th>Job</th><th>Customer</th><th>Appliance / fault</th><th>Preferred / confirmed</th><th>Technician</th><th>Status</th><th /></tr></thead><tbody>
            {loading.jobs ? <tr><td colSpan={7}><Loading /></td></tr> : jobs.slice(0, 7).map(j => (
              <tr key={j.id} className="click" onClick={() => nav(`/admin/jobs/${j.id}`)}>
                <td className="tnum">{j.jobNo}</td><td><strong>{j.customerName}</strong><span className="sub">{j.suburb}</span></td>
                <td><strong>{j.appliance}</strong><span className="sub">{j.fault.slice(0, 42)}{j.fault.length > 42 ? '…' : ''}</span></td>
                <td>{j.confirmedSlot ? <><strong>{dayLabel(j.confirmedSlot.date)}</strong><span className="sub">{j.confirmedSlot.window}</span></> : j.slots?.[0] ? <>{dayLabel(j.slots[0].date)}<span className="sub">{j.slots[0].window}</span></> : '—'}</td>
                <td>{j.technicianName ? <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><Avatar name={j.technicianName} size={28} soft />{j.technicianName.split(' ')[0]}</span> : <span style={{ color: 'var(--bad-ink)', fontWeight: 500 }}>Unassigned</span>}</td>
                <td><StatusBadge status={j.status} /></td>
                <td>{j.status === 'new'
                  ? <button className="btn sec sm" onClick={e => { e.stopPropagation(); nav(`/admin/requests?assign=${j.id}`); }}>Assign</button>
                  : <button className="btn out sm" onClick={e => { e.stopPropagation(); nav(`/admin/jobs/${j.id}`); }}>View</button>}</td>
              </tr>
            ))}
            {!loading.jobs && !jobs.length && <tr><td colSpan={7} className="empty">No service requests yet. New requests from the website appear here instantly.</td></tr>}
          </tbody></table></div>
        </div>

        <div className="grid g3">
          <div className="card stack-sm"><div className="between"><h3>Technician availability</h3><span className="live on">Live</span></div>
            {technicians.map(t => { const l = jobs.filter(j => j.technicianId === t.id && OPEN(j)).length; const [sl, sk] = TSTAT[t.status] ?? ['—', '']; return (
              <div key={t.id} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><Avatar name={t.name} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}><div className="between"><strong style={{ color: '#FFFFFF' }}>{t.name}</strong><span className="small muted" style={{ color: '#FFFFFF' }}>{l} open · {t.zone}</span></div><div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${Math.min(100, l * 20)}%` }} /></div></div>
                <span className={`pill ${sk}`}>{sl}</span></div>); })}
          </div>
          <div className="card stack-sm"><h3 style={{ color: '#8FB3FF' }}>Requests received · last 7 days</h3><span className="small muted">{created.reduce((a, b) => a + b, 0)} requests</span>
            <div className="vbars" style={{ height: 180 }}>{created.map((v, i) => (
              <div key={days[i]} className="c"><span className="small muted tnum">{v}</span><div className={`b ${i === 6 ? 'hi' : ''}`} style={{ height: Math.max(4, (v / mx) * 130) }} />
                <span className={`small ${i === 6 ? '' : 'muted'}`}>{new Date(days[i] + 'T12:00').toLocaleDateString('en-NZ', { weekday: 'short' })}</span></div>))}</div>
          </div>
          <div className="card stack-sm"><div className="between"><h3>Recent communications</h3><Link to="/admin/comms" className="small">View log</Link></div>
            {messages.slice(0, 5).map(m => (
              <div key={m.id} className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><IBox icon={CH[m.channel]?.[1] ?? 'bell'} size={32} />
                <div style={{ flex: 1, minWidth: 0 }}><span className="small">{m.text.slice(0, 58)}{m.text.length > 58 ? '…' : ''}</span><span className="sub">{CH[m.channel]?.[0]} · {m.recipient} · {ago(m.at)}</span></div></div>
            ))}
            {!messages.length && <p className="small muted">No messages sent yet.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
