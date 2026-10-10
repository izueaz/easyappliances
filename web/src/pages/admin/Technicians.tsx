/* B05 Technicians */
import { useNavigate } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import type { TechStatus } from '@shared/types';
import { db } from '../../lib/firebase';
import { useStore } from '../../data/store';
import { OPEN, TSTAT } from '../../lib/domain';
import { Icon } from '../../ui/Icon';
import { Avatar, Kpi, Loading, PageHead, StatusBadge } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

export default function Technicians() {
  const { technicians, jobs, loading } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const on = technicians.filter(t => t.status !== 'off').length;
  const avgR = technicians.length ? (technicians.reduce((a, t) => a + t.rating, 0) / technicians.length).toFixed(1) : '—';
  const ff = technicians.length ? Math.round((100 * technicians.reduce((a, t) => a + (t.firstFixRate || 0), 0)) / technicians.length) : 0;
  const setStatus = async (id: string, status: TechStatus) => {
    try { await updateDoc(doc(db, 'technicians', id), { status }); toast('Status updated'); } catch (e) { toast(errorText(e), 'shield'); }
  };
  return (
    <>
      <PageHead title="Technicians" sub={`${technicians.length} field technicians · ${on} on shift today`} />
      <div className="stack" style={{ gap: 20 }}>
        <div className="grid g4">
          <Kpi icon="users" label="On shift today" value={`${on} of ${technicians.length}`} />
          <Kpi icon="clipboard" label="Open jobs assigned" value={jobs.filter(j => j.technicianId && OPEN(j)).length} />
          <Kpi icon="star" label="Average rating" value={`${avgR} / 5`} />
          <Kpi icon="check" label="First-time fix rate" value={`${ff}%`} delta="Target 90%" tone="ok" />
        </div>
        {loading.technicians ? <Loading /> : (
          <div className="grid g2">{technicians.map(t => {
            const open = jobs.filter(j => j.technicianId === t.id && OPEN(j));
            const done = jobs.filter(j => j.technicianId === t.id && j.status === 'completed').length;
            return (
              <div key={t.id} className="card stack">
                <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}><Avatar name={t.name} size={56} />
                  <div style={{ flex: 1, minWidth: 0 }}><h3>{t.name}</h3><span className="small muted">{t.role} · {t.years} years</span></div>
                  <select className="in" style={{ width: 'auto', minHeight: 36, padding: '6px 10px' }} aria-label={`Status for ${t.name}`} value={t.status} onChange={e => setStatus(t.id, e.target.value as TechStatus)}>
                    {(Object.keys(TSTAT) as TechStatus[]).map(k => <option key={k} value={k}>{TSTAT[k][0]}</option>)}</select></div>
                <div className="row small muted" style={{ gap: 20 }}><span className="row" style={{ gap: 6 }}><Icon name="pin" size={16} /> {t.zone} zone</span><span className="row" style={{ gap: 6 }}><Icon name="phone" size={16} /> {t.phone}</span></div>
                <div className="row" style={{ gap: 6 }}>{t.skills.map(s => <span key={s} className="pill info">{s}</span>)}</div>
                <div className="grid g3" style={{ gap: 10 }}>{([['Open jobs', open.length], ['Completed', done], ['Rating', t.rating]] as const).map(([l, v]) => (
                  <div key={l} style={{ background: 'var(--bg)', borderRadius: 12, padding: 12 }}><div style={{ fontSize: 22, fontWeight: 700 }} className="tnum">{v}</div><span className="small muted">{l}</span></div>))}</div>
                <div className="stack-sm" style={{ gap: 6 }}>
                  {open.slice(0, 3).map(j => <div key={j.id} className="between small" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav(`/admin/jobs/${j.id}`)}><span>{j.jobNo} · {j.appliance} · {j.suburb}</span><StatusBadge status={j.status} /></div>)}
                  {!open.length && <span className="small muted">No open jobs.</span>}
                </div>
              </div>);
          })}</div>
        )}
        <p className="small muted">To add a technician: create their sign-in, give it the technician role (<code>npm run set-role -- email technician</code>) and add a document in <code>technicians/&lt;their uid&gt;</code>.</p>
      </div>
    </>
  );
}
