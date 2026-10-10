/* B10 Reports & analytics — calculated live from jobs, orders and technicians. */
import type { JobStatus } from '@shared/types';
import { useStore } from '../../data/store';
import { STATUS, fmtMinutes, jobTotal, responseTimes } from '../../lib/domain';
import { money } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Kpi, PageHead } from '../../ui/kit';

export default function Reports() {
  const { jobs, orders, technicians } = useStore();
  const done = jobs.filter(j => j.status === 'completed');
  const repairRev = jobs.filter(j => j.payment.status === 'paid').reduce((a, j) => a + jobTotal(j), 0);
  const shopRev = orders.filter(o => o.payment.status === 'paid').reduce((a, o) => a + o.total, 0);
  const resp = responseTimes(jobs);
  const avg = resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : null;
  const byApp: Record<string, number> = {}; jobs.forEach(j => { byApp[j.appliance] = (byApp[j.appliance] || 0) + 1; });
  const apps = Object.entries(byApp).sort((a, b) => b[1] - a[1]); const mxA = Math.max(1, ...apps.map(a => a[1]));
  const byStatus = (Object.keys(STATUS) as JobStatus[]).map(k => [k, jobs.filter(j => j.status === k).length] as const).filter(x => x[1]); const mxS = Math.max(1, ...byStatus.map(x => x[1]));
  const rating = (technicians.reduce((a, t) => a + t.rating, 0) / Math.max(1, technicians.length)).toFixed(1);
  return (
    <>
      <PageHead title="Reports & analytics" sub="Live figures calculated from the jobs, orders and technicians collections" />
      <div className="stack" style={{ gap: 20 }}>
        <div className="grid g4">
          <Kpi icon="check" label="Jobs completed" value={done.length} delta={`${jobs.length} jobs logged in total`} />
          <Kpi icon="clock" label="Avg. first response" value={fmtMinutes(avg)} delta="Target: under 30 min (was 24–48 h by email)" tone="ok" />
          <Kpi icon="star" label="Technician rating" value={`${rating} / 5`} />
          <Kpi icon="chart" label="Paid revenue" value={money(repairRev + shopRev)} delta={`Repairs ${money(repairRev)} · Shop ${money(shopRev)}`} />
        </div>
        <div className="grid g2">
          <div className="card stack-sm"><h3>Jobs by status</h3><span className="small muted">Current pipeline</span>
            <div className="vbars">{byStatus.map(([k, v]) => <div key={k} className="c"><span className="small tnum">{v}</span><div className={`b ${k === 'new' ? 'hi' : ''}`} style={{ height: (v / mxS) * 160 }} /><span className="small muted" style={{ textAlign: 'center' }}>{STATUS[k][0]}</span></div>)}</div></div>
          <div className="card stack-sm"><h3>Jobs by appliance</h3>
            {apps.map(([a, v]) => <div key={a} className="stack-sm" style={{ gap: 6 }}><div className="between small"><span>{a}</span><strong>{v} · {Math.round((100 * v) / jobs.length)}%</strong></div><div className="bar"><i style={{ width: `${(v / mxA) * 100}%` }} /></div></div>)}
            {!apps.length && <p className="small muted">No jobs yet.</p>}</div>
        </div>
        <div className="grid g2">
          <div className="card stack-sm"><h3>Customer response time: before vs after</h3><span className="small muted">Time from customer contact to first reply</span>
            <div className="stack-sm" style={{ gap: 6 }}><div className="between small"><span>Email-based process (before)</span><strong>avg. 36 hours</strong></div><div className="bar" style={{ height: 14 }}><i style={{ width: '100%', background: 'var(--muted-ink)' }} /></div></div>
            <div className="stack-sm" style={{ gap: 6 }}><div className="between small"><span>Web &amp; mobile portal (now)</span><strong>{avg == null ? '—' : `avg. ${fmtMinutes(avg)}`}</strong></div><div className="bar" style={{ height: 14 }}><i style={{ width: `${avg == null ? 0 : Math.max(1, Math.min(100, (avg / 2160) * 100))}%` }} /></div></div>
            <div className="banner info"><Icon name="check" size={18} /> Admin time saved is estimated at 18–22 hours per week (proposal success metric).</div></div>
          <div className="card pad0"><div className="card-h"><h3>Technician performance</h3></div>
            <div className="tbl-wrap"><table className="t"><thead><tr><th>Technician</th><th>Assigned</th><th>Completed</th><th>First-fix</th><th>Rating</th></tr></thead><tbody>
              {technicians.map(t => <tr key={t.id}><td><strong>{t.name}</strong><span className="sub">{t.zone}</span></td><td className="tnum">{jobs.filter(j => j.technicianId === t.id).length}</td>
                <td className="tnum">{jobs.filter(j => j.technicianId === t.id && j.status === 'completed').length}</td><td className="tnum">{Math.round((t.firstFixRate || 0) * 100)}%</td><td className="tnum">{t.rating}</td></tr>)}
            </tbody></table></div></div>
        </div>
      </div>
    </>
  );
}
