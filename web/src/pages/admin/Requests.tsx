/* B02 Service requests & assignment */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { JobStatus } from '@shared/types';
import { useStore } from '../../data/store';
import { OPEN, STATUS } from '../../lib/domain';
import { ago } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Loading, PageHead, Search, StatusBadge } from '../../ui/kit';
import { AssignPanel } from './AssignPanel';

export default function Requests() {
  const { jobs, loading } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [f, setF] = useState<{ status: JobStatus | 'all'; q: string }>({ status: 'all', q: '' });
  const counts = Object.fromEntries((Object.keys(STATUS) as JobStatus[]).map(k => [k, jobs.filter(j => j.status === k).length])) as Record<JobStatus, number>;
  const list = jobs.filter(j => (f.status === 'all' || j.status === f.status) && (!f.q || `${j.jobNo} ${j.customerName} ${j.appliance} ${j.suburb}`.toLowerCase().includes(f.q.toLowerCase())));
  const sel = jobs.find(j => j.id === params.get('assign'));
  const openAssign = (id: string) => setParams({ assign: id });

  return (
    <>
      <PageHead title="Service requests" sub={`${jobs.filter(OPEN).length} open · ${counts.new || 0} new awaiting technician assignment`}
        actions={<Search id="req-q" value={f.q} onChange={q => setF({ ...f, q })} placeholder="Search jobs or customers" />} />
      <div className="card flat row" style={{ padding: '14px 18px', marginBottom: 20, gap: 8 }}>
        {([['all', `All (${jobs.length})`], ...(Object.keys(STATUS) as JobStatus[]).map(k => [k, `${STATUS[k][0]} (${counts[k] || 0})`])] as Array<[JobStatus | 'all', string]>).map(([k, l]) => (
          <button key={k} className={`chip ${f.status === k ? 'on' : ''}`} aria-pressed={f.status === k} onClick={() => setF({ ...f, status: k })}>{l}</button>
        ))}
      </div>
      <div className={sel ? 'split' : ''} style={sel ? { gridTemplateColumns: 'minmax(0,1fr) 400px' } : undefined}>
        <div className="card pad0"><div className="tbl-wrap"><table className="t"><thead><tr><th>Job</th><th>Customer</th><th>Appliance / fault</th><th>Preferred</th><th>Status</th><th /></tr></thead><tbody>
          {loading.jobs ? <tr><td colSpan={6}><Loading /></td></tr> : list.map(j => (
            <tr key={j.id} className={`click ${sel?.id === j.id ? 'sel' : ''}`} onClick={() => nav(`/admin/jobs/${j.id}`)} data-testid={`req-${j.jobNo}`}>
              <td className="tnum"><strong>{j.jobNo}</strong><span className="sub">{ago(j.createdAt)}</span></td>
              <td><strong>{j.customerName}</strong><span className="sub">{j.suburb}{j.technicianName ? ` · ${j.technicianName}` : ''}</span></td>
              <td><strong>{j.appliance}</strong><span className="sub">{j.fault.slice(0, 40)}{j.fault.length > 40 ? '…' : ''}</span></td>
              <td>{j.confirmedSlot ? <><strong>{dayLabel(j.confirmedSlot.date)}</strong><span className="sub">{j.confirmedSlot.window}</span></> : j.slots?.[0] ? <>{dayLabel(j.slots[0].date)}<span className="sub">{j.slots[0].window}</span></> : '—'}</td>
              <td><StatusBadge status={j.status} /></td>
              <td style={{ textAlign: 'right' }}>{j.status === 'new'
                ? <button className="btn sec sm" onClick={e => { e.stopPropagation(); openAssign(j.id); }}>Assign</button>
                : <button className="btn out sm" onClick={e => { e.stopPropagation(); nav(`/admin/jobs/${j.id}`); }}>Open</button>}</td>
            </tr>
          ))}
          {!loading.jobs && !list.length && <tr><td colSpan={6} className="empty">No requests match this filter.</td></tr>}
        </tbody></table></div></div>
        {sel && <AssignPanel key={sel.id} job={sel} onClose={() => setParams({})} />}
      </div>
    </>
  );
}
