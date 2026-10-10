/* Assign technician panel (B02/B03/B04) — calls assignTechnician(): checks shift, slot and double-booking, then notifies. */
import { useEffect, useState } from 'react';
import type { Job } from '@shared/types';
import type { WithId } from '../../data/hooks';
import { useAuth } from '../../data/auth';
import { useStore } from '../../data/store';
import { assignTechnician } from '../../services';
import { recommend } from '../../lib/domain';
import { ORDINAL } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Avatar, FieldError } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

export function AssignPanel({ job, onClose }: { job: WithId<Job>; onClose: () => void }) {
  const { technicians, jobs } = useStore();
  const { name } = useAuth();
  const toast = useToast();
  const rec = recommend(job, technicians, jobs);
  const [slot, setSlot] = useState(() => Math.max(0, job.confirmedSlot ? job.slots.findIndex(s => s.date === job.confirmedSlot!.date && s.window === job.confirmedSlot!.window) : 0));
  const [tech, setTech] = useState<string | null>(job.technicianId ?? rec[0]?.t.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setError(''); }, [slot, tech]);

  const assign = async () => {
    if (!tech) return;
    setBusy(true); setError('');
    try {
      await assignTechnician({ jobId: job.id, technicianId: tech, slotIndex: slot, by: name });
      const t = technicians.find(x => x.id === tech);
      toast(`${job.jobNo} assigned to ${t?.name ?? 'technician'} — customer notified`);
      onClose();
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <div className="card stack panel" style={{ boxShadow: 'var(--shadow-lg)', borderColor: 'var(--primary)', gap: 14 }} role="region" aria-label={`Assign technician to ${job.jobNo}`}>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div><span className="over" style={{ color: 'var(--primary)' }}>{job.technicianId ? 'Reassign technician' : 'Assign technician'}</span><h3>{job.jobNo} · {job.appliance}</h3></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
      </div>
      <div className="row" style={{ gap: 12, background: 'var(--bg)', borderRadius: 12, padding: 12, flexWrap: 'nowrap' }}><Avatar name={job.customerName} size={40} soft />
        <div style={{ minWidth: 0 }}><strong>{job.customerName}</strong><span className="sub">{job.address}, {job.suburb} · {job.phone}</span></div></div>
      <p className="small muted">“{job.fault.slice(0, 140)}{job.fault.length > 140 ? '…' : ''}”</p>
      <strong className="small">Customer’s preferred slots</strong>
      {job.slots.map((s, i) => (
        <button key={i} className={`slot ${slot === i ? 'on' : ''}`} aria-pressed={slot === i} onClick={() => setSlot(i)}>
          <span className={`pill ${slot === i ? 'info' : ''}`}>{ORDINAL[i]}</span><span className="small"><strong>{dayLabel(s.date)}</strong> · {s.window}</span></button>
      ))}
      <strong className="small">Recommended technicians</strong>
      {rec.length ? rec.map(({ t, score, load }) => (
        <button key={t.id} className={`slot ${tech === t.id ? 'on' : ''}`} aria-pressed={tech === t.id} onClick={() => setTech(t.id)}>
          <Avatar name={t.name} size={36} />
          <div style={{ flex: 1, minWidth: 0 }}><strong className="small">{t.name}</strong><span className="sub">{t.skills.join(', ')} · {load} open job{load === 1 ? '' : 's'}</span></div>
          <span className={`pill ${score >= 85 ? 'ok' : ''}`}>{score}% match</span>
        </button>
      )) : <p className="small muted">No technicians on shift.</p>}
      <div className="banner info"><Icon name="bell" size={18} /> The customer is notified in their account{job.notify?.email ? ' and by email' : ''}.</div>
      <FieldError msg={error} />
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <button className="btn out" style={{ flex: 1 }} onClick={onClose}>Cancel</button>
        <button className="btn pri" style={{ flex: 1 }} onClick={assign} disabled={!tech || busy}>{busy ? 'Assigning…' : 'Assign & notify'}</button>
      </div>
    </div>
  );
}
