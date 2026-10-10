/** Job work cards shared by the admin job page (B03) and the technician page: status, parts, internal notes. */
import { useState } from 'react';
import { addDoc, collection, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import { NEXT_STATUS } from '@shared/constants';
import type { InternalNote, Job, JobStatus } from '@shared/types';
import type { WithId } from '../../data/hooks';
import { useLiveQuery } from '../../data/hooks';
import { useAuth } from '../../data/auth';
import { updateJobStatus } from '../../services';
import { db } from '../../lib/firebase';
import { nowNZ } from '../../lib/time';
import { jobTotal } from '../../lib/domain';
import { ago, fmtDT, money2 } from '../../lib/format';
import { Icon, type IconName } from '../../ui/Icon';
import { Avatar, FieldError } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

const ACTIONS: Array<[JobStatus, string, IconName]> = [['in_progress', 'Start repair', 'wrench'], ['awaiting_parts', 'Awaiting parts', 'package'], ['completed', 'Mark completed', 'check']];

export function StatusActions({ job, staff }: { job: WithId<Job>; staff: boolean }) {
  const { name } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState<JobStatus | null>(null);
  const allowed = NEXT_STATUS[job.status];
  const set = async (status: JobStatus, label: string) => {
    setBusy(status);
    try { await updateJobStatus({ jobId: job.id, status, by: name }); toast(`${job.jobNo} ${label.toLowerCase()} — customer notified`); }
    catch (e) { toast(errorText(e), 'shield'); } finally { setBusy(null); }
  };
  const last = (job.timeline || []).slice(-1)[0];
  return (
    <div className="card row" style={{ marginBottom: 20, gap: 10 }}>
      <strong className="small" style={{ marginRight: 6 }}>Update status:</strong>
      {ACTIONS.map(([k, l, i]) => (
        <button key={k} className={`btn ${job.status === k ? 'pri' : 'out'} sm`} disabled={!allowed.includes(k) || !job.technicianId || !!busy} onClick={() => set(k, l)}>
          <Icon name={i} size={16} /> {busy === k ? 'Saving…' : l}</button>
      ))}
      {staff && allowed.includes('cancelled') && <button className="btn out sm" disabled={!!busy} onClick={() => { if (confirm(`Cancel ${job.jobNo}? The customer will see it as cancelled.`)) void set('cancelled', 'Cancelled'); }}><Icon name="x" size={16} /> Cancel job</button>}
      {staff && job.status === 'cancelled' && <button className="btn out sm" disabled={!!busy} onClick={() => set('new', 'Reopened')}>Reopen</button>}
      {!job.technicianId && job.status !== 'cancelled' && <span className="small muted">Assign a technician first.</span>}
      {last && <span style={{ marginLeft: 'auto' }} className="small muted">Last update {ago(last.at)} by {last.by}</span>}
    </div>
  );
}

export function PartsCard({ job, children, technician = false }: { job: WithId<Job>; children?: React.ReactNode; technician?: boolean }) {
  const toast = useToast();
  const [d, setD] = useState({ part: '', qty: '1', unit: '' });
  const [error, setError] = useState('');
  // Technicians may change parts only while working on the job (firestore.rules); the office until it is paid.
  const techCanEdit = ['in_progress', 'awaiting_parts'].includes(job.status);
  const locked = job.status === 'completed' || job.status === 'cancelled' || job.payment.status === 'paid' || (technician && !techCanEdit);
  const add = async () => {
    const unit = parseFloat(d.unit.replace(/[^0-9.]/g, '')), qty = parseInt(d.qty, 10) || 1;
    if (!d.part.trim() || !(unit >= 0) || qty < 1) return setError('Enter an item name, a quantity and a unit price.');
    setError('');
    try { await updateDoc(doc(db, 'jobs', job.id), { parts: [...(job.parts || []), { name: d.part.trim(), qty, unit }], updatedAt: nowNZ() }); setD({ part: '', qty: '1', unit: '' }); toast('Item added'); }
    catch (e) { setError(errorText(e)); }
  };
  const remove = async (i: number) => {
    try { await updateDoc(doc(db, 'jobs', job.id), { parts: job.parts.filter((_, k) => k !== i), updatedAt: nowNZ() }); } catch (e) { toast(errorText(e), 'shield'); }
  };
  return (
    <div className="card pad0">
      <div className="card-h"><div><h3>Parts &amp; costs</h3><span className="small muted">Estimated total {money2(jobTotal(job))} incl. GST</span></div>{children}</div>
      <div className="tbl-wrap"><table className="t"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Total</th><th /></tr></thead><tbody>
        {(job.parts || []).map((p, i) => (
          <tr key={i}><td><strong>{p.name}</strong></td><td className="tnum">{p.qty}</td><td className="tnum">{money2(p.unit)}</td><td className="tnum">{money2(p.qty * p.unit)}</td>
            <td style={{ textAlign: 'right' }}>{!locked && <button className="icon-btn" aria-label={`Remove ${p.name}`} onClick={() => remove(i)}><Icon name="x" size={14} /></button>}</td></tr>
        ))}
        <tr><td><strong>Call-out &amp; diagnosis</strong><span className="sub">Fixed fee</span></td><td className="tnum">1</td><td className="tnum">{money2(job.payment.callOut)}</td><td className="tnum">{money2(job.payment.callOut)}</td><td /></tr>
      </tbody></table></div>
      {!locked && (
        <div className="row" style={{ padding: '14px 24px', gap: 8, flexWrap: 'wrap' }}>
          <input className="in" style={{ flex: 2, minWidth: 160 }} placeholder="Part or labour item" aria-label="Part or labour item" value={d.part} onChange={e => setD({ ...d, part: e.target.value })} />
          <input className="in" style={{ width: 70 }} inputMode="numeric" aria-label="Quantity" value={d.qty} onChange={e => setD({ ...d, qty: e.target.value })} />
          <input className="in" style={{ width: 110 }} inputMode="decimal" placeholder="Unit $" aria-label="Unit price" value={d.unit} onChange={e => setD({ ...d, unit: e.target.value })} />
          <button className="btn out" onClick={add}>Add item</button>
          <FieldError msg={error} />
        </div>
      )}
      {technician && job.status === 'assigned' && <p className="small muted" style={{ padding: '0 24px 16px' }}>Start the repair to add parts.</p>}
    </div>
  );
}

export function NotesCard({ job }: { job: WithId<Job> }) {
  const { name } = useAuth();
  const toast = useToast();
  const notes = useLiveQuery<InternalNote>(query(collection(db, 'jobs', job.id, 'internal'), orderBy('at')), `notes:${job.id}`);
  const [text, setText] = useState('');
  const add = async () => {
    if (!text.trim()) return;
    try { await addDoc(collection(db, 'jobs', job.id, 'internal'), { by: name, at: nowNZ(), text: text.trim() } satisfies InternalNote); setText(''); toast('Note added'); }
    catch (e) { toast(errorText(e), 'shield'); }
  };
  return (
    <div className="card stack-sm"><h3>Internal notes</h3><span className="small muted">Office and the assigned technician only — never shown to the customer.</span>
      {notes.data.map(n => (
        <div key={n.id} className="row" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}><Avatar name={n.by} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}><div className="row" style={{ gap: 8 }}><strong>{n.by}</strong><span className="small muted">{fmtDT(n.at)}</span></div><p>{n.text}</p></div></div>
      ))}
      {!notes.loading && !notes.data.length && <p className="small muted">No notes yet.</p>}
      <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={e => { e.preventDefault(); void add(); }}>
        <input className="in" placeholder="Add an internal note…" aria-label="Internal note" value={text} onChange={e => setText(e.target.value)} maxLength={2000} />
        <button className="btn sec" type="submit">Add note</button>
      </form>
    </div>
  );
}
