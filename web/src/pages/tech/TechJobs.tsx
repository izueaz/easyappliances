/**
 * Technician view (web stand-in until the Android app): own jobs only — what the rules allow a technician to read.
 * Status changes go through updateJobStatus(), which also notifies the customer.
 */
import { useState } from 'react';
import { collection, doc, query, updateDoc, where } from 'firebase/firestore';
import type { Job, TechStatus } from '@shared/types';
import { db } from '../../lib/firebase';
import { useAuth } from '../../data/auth';
import { useLiveQuery } from '../../data/hooks';
import { useStore } from '../../data/store';
import { OPEN, TSTAT, jobPhotos } from '../../lib/domain';
import { firstName } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Loading, StatusBadge } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import { NotesCard, PartsCard, StatusActions } from '../admin/JobWork';
import { ChangeLogin } from '../../ui/ChangeLogin';

export default function TechJobs() {
  const { user, name } = useAuth();
  const { technicians } = useStore();
  const toast = useToast();
  const uid = user!.uid;
  const jobs = useLiveQuery<Job>(query(collection(db, 'jobs'), where('technicianId', '==', uid)), `tech-jobs:${uid}`);
  const me = technicians.find(t => t.id === uid);
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const sorted = [...jobs.data].sort((a, b) => (a.confirmedSlot?.date ?? '9').localeCompare(b.confirmedSlot?.date ?? '9') || (a.confirmedSlot?.window ?? '').localeCompare(b.confirmedSlot?.window ?? ''));
  const list = sorted.filter(j => (showDone ? !OPEN(j) : OPEN(j)));
  const setStatus = async (status: TechStatus) => {
    try { await updateDoc(doc(db, 'technicians', uid), { status }); toast('Availability updated'); } catch (e) { toast(errorText(e), 'shield'); }
  };

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div className="stack-sm" style={{ gap: 4 }}><span className="small muted">Technician</span><h1>Kia ora, {firstName(name)}</h1>
          <p className="muted">{jobs.data.filter(OPEN).length} open job{jobs.data.filter(OPEN).length === 1 ? '' : 's'} assigned to you.</p></div>
        {me && <label className="row" style={{ gap: 8 }}><span className="small muted">My availability</span>
          <select className="in" style={{ width: 'auto' }} value={me.status} onChange={e => setStatus(e.target.value as TechStatus)} aria-label="My availability">
            {(Object.keys(TSTAT) as TechStatus[]).map(k => <option key={k} value={k}>{TSTAT[k][0]}</option>)}</select></label>}
      </div>
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={!showDone} className={!showDone ? 'on' : ''} onClick={() => setShowDone(false)}>Open jobs</button>
        <button role="tab" aria-selected={showDone} className={showDone ? 'on' : ''} onClick={() => setShowDone(true)}>Completed</button>
      </div>
      {jobs.loading ? <Loading /> : !list.length ? <div className="card empty">{showDone ? 'No completed jobs yet.' : 'No open jobs — the office will assign your next one.'}</div> : list.map(j => {
        const open = openId === j.id;
        const photos = jobPhotos(j);
        return (
          <div key={j.id} className="stack" style={{ gap: 12 }}>
            <div className="card stack-sm">
              <div className="between"><div className="row" style={{ gap: 10 }}><h3>{j.jobNo} · {j.appliance}</h3><StatusBadge status={j.status} /></div>
                <button className="btn out sm" aria-expanded={open} onClick={() => setOpenId(open ? null : j.id)}>{open ? 'Hide details' : 'Open job'}</button></div>
              <div className="row small" style={{ gap: 18 }}>
                <span className="row" style={{ gap: 6 }}><Icon name="calendar" size={16} /> {j.confirmedSlot ? `${dayLabel(j.confirmedSlot.date)}, ${j.confirmedSlot.window}` : 'Not scheduled'}</span>
                <span className="row" style={{ gap: 6 }}><Icon name="pin" size={16} /> <a href={`https://maps.google.com/?q=${encodeURIComponent(`${j.address}, ${j.suburb}, Auckland`)}`} target="_blank" rel="noreferrer">{j.address}, {j.suburb}</a></span>
                <span className="row" style={{ gap: 6 }}><Icon name="phone" size={16} /> <a href={`tel:${j.phone.replace(/\s/g, '')}`}>{j.customerName} · {j.phone}</a></span>
              </div>
              <p className="muted">“{j.fault}”{j.errorCode && <> <span className="pill bad">Error {j.errorCode}</span></>}</p>
              {open && photos.length > 0 && <div className="thumbs">{photos.map((p, i) => <a key={i} href={p} target="_blank" rel="noreferrer" className="thumb photo-link" style={{ backgroundImage: `url("${p}")` }} aria-label={`Photo ${i + 1}`} />)}</div>}
            </div>
            {open && <><StatusActions job={j} staff={false} /><div className="grid g2"><PartsCard job={j} technician /><NotesCard job={j} /></div></>}
          </div>
        );
      })}
      <details className="card"><summary style={{ cursor: 'pointer', fontWeight: 600 }}>My sign-in details</summary><div style={{ marginTop: 16 }}><ChangeLogin /></div></details>
    </section>
  );
}
