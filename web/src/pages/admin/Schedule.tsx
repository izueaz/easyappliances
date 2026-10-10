/* B04 Schedule & dispatch board */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { VISIT_WINDOWS } from '@shared/constants';
import type { Job } from '@shared/types';
import { useStore } from '../../data/store';
import { TSTAT } from '../../lib/domain';
import { today, ymd } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Avatar, PageHead } from '../../ui/kit';

const kind = (s: Job['status']) => ({ completed: 'ok', in_progress: 'warn', awaiting_parts: 'bad' } as Record<string, string>)[s] ?? '';

export default function Schedule() {
  const { jobs, technicians } = useStore();
  const nav = useNavigate();
  const [d, setDay] = useState(today());
  const jobsDay = jobs.filter(j => j.confirmedSlot?.date === d && j.status !== 'cancelled');
  // Seeded/legacy windows that aren't one of today's standard windows still show, in an extra column.
  const windows = [...VISIT_WINDOWS, ...new Set(jobsDay.map(j => j.confirmedSlot!.window).filter(w => !VISIT_WINDOWS.includes(w)))];
  const unsched = jobs.filter(j => j.status === 'new');
  const shift = (n: number) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x); };

  return (
    <>
      <PageHead title="Schedule & dispatch"
        sub={`${new Date(d + 'T12:00').toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long' })} · ${jobsDay.length} appointments · ${unsched.length} awaiting a slot`}
        actions={<>
          <button className="btn out sm" aria-label="Previous day" onClick={() => setDay(shift(-1))}><Icon name="back" size={16} /></button>
          <input type="date" className="in" style={{ width: 'auto', minHeight: 36 }} value={d} onChange={e => e.target.value && setDay(e.target.value)} aria-label="Choose day" />
          <button className="btn out sm" aria-label="Next day" onClick={() => setDay(shift(1))}><Icon name="chevron" size={16} /></button>
          <button className="btn out sm" onClick={() => setDay(today())}>Today</button>
        </>} />
      <div className="stack" style={{ gap: 20 }}>
        <div className="card pad0">
          <div className="card-h"><h3>Dispatch board</h3><div className="row" style={{ gap: 6 }}><span className="pill info">Assigned</span><span className="pill warn">In progress</span><span className="pill bad">Awaiting parts</span><span className="pill ok">Completed</span></div></div>
          <div className="tbl-wrap"><div className="board" style={{ gridTemplateColumns: `200px repeat(${windows.length},minmax(120px,1fr))` }}>
            <div className="bh">Technician</div>{windows.map(w => <div key={w} className="bh">{w}</div>)}
            {technicians.map(t => (
              <div key={t.id} style={{ display: 'contents' }}>
                <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={t.name} size={34} soft={t.status === 'off'} />
                  <div style={{ minWidth: 0 }}><strong className="small">{t.name}</strong><span className="sub">{t.zone} · {TSTAT[t.status]?.[0]}</span></div></div>
                {windows.map(w => (
                  <div key={w}>{jobsDay.filter(j => j.technicianId === t.id && j.confirmedSlot!.window === w).map(j => (
                    <div key={j.id} className={`blk ${kind(j.status)}`} role="button" tabIndex={0} onClick={() => nav(`/admin/jobs/${j.id}`)} onKeyDown={e => { if (e.key === 'Enter') nav(`/admin/jobs/${j.id}`); }}>
                      <strong className="small">{j.jobNo} · {j.appliance}</strong><span className="sub">{j.suburb}</span></div>
                  ))}</div>
                ))}
              </div>
            ))}
          </div></div>
        </div>
        <div className="grid g2">
          <div className="card stack-sm"><h3>Awaiting a time slot</h3>
            {unsched.map(j => (
              <div key={j.id} className="row" style={{ gap: 12, border: '1px solid var(--line)', borderRadius: 12, padding: 12, flexWrap: 'nowrap' }}>
                <div style={{ flex: 1, minWidth: 0 }}><strong className="small">{j.jobNo} · {j.appliance} · {j.suburb}</strong><span className="sub">Prefers {j.slots.map(s => `${dayLabel(s.date)} ${s.window.split(' – ')[0]}`).join(' · ')}</span></div>
                <button className="btn sec sm" onClick={() => nav(`/admin/requests?assign=${j.id}`)}>Schedule</button>
              </div>
            ))}
            {!unsched.length && <p className="small muted">Every request has a confirmed time.</p>}
          </div>
          <div className="card stack-sm"><h3>Technician capacity</h3>
            {technicians.map(t => { const n = jobsDay.filter(j => j.technicianId === t.id).length; return (
              <div key={t.id} className="stack-sm" style={{ gap: 6 }}><div className="between"><strong className="small">{t.name}</strong><span className="small muted">{t.status === 'off' ? 'Off today' : `${n} of ${VISIT_WINDOWS.length} slots`}</span></div>
                <div className="bar"><i style={{ width: `${(n / VISIT_WINDOWS.length) * 100}%` }} /></div></div>); })}
          </div>
        </div>
      </div>
    </>
  );
}
