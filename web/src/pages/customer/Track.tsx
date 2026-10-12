/* F08 Job tracking — live: every change by the office or technician appears without a refresh. */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../../data/store';
import { createPayment, jobAmount, paidSummary } from '../../services';
import { CH, OPEN, groupMsgs, jobPhotos, jobTotal } from '../../lib/domain';
import { fmtDT, fmtTime, money2, ORDINAL } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Avatar, IBox, Loading, StatusBadge } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

export default function Track() {
  const { id } = useParams();
  const { jobs, technicians, messages, loading } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [paying, setPaying] = useState(false);
  if (loading.jobs) return <section className="wrap page"><Loading /></section>;
  const j = jobs.find(x => x.id === id) ?? jobs.find(OPEN) ?? jobs[0];
  if (!j) return <section className="wrap page"><div className="card empty">You don’t have any jobs yet. <Link to="/book">Book a repair</Link>.</div></section>;

  const steps: Array<[string, string]> = [['new', 'Request received'], ['assigned', 'Technician assigned'], ['confirmed', 'Appointment confirmed'],
    ['in_progress', j.status === 'awaiting_parts' ? 'Awaiting parts' : 'Repair in progress'], ['completed', 'Completed']];
  const tl = (s: string) => (j.timeline || []).find(t => t.status === s);
  const prog = j.status === 'new' ? 0 : j.status === 'assigned' ? 2 : ['in_progress', 'awaiting_parts'].includes(j.status) ? 3 : j.status === 'completed' ? 5 : 0;
  const tech = j.technicianId ? technicians.find(t => t.id === j.technicianId) : undefined;
  const msgs = groupMsgs(messages.filter(m => m.jobNo === j.jobNo && j.jobNo));
  const photos = jobPhotos(j);
  const deposit = j.payment.status === 'deposit_requested';
  const due = jobAmount(j, deposit);
  const paidNow = paidSummary(jobAmount(j, false), j.payment.amountPaid);   // what Stripe actually received

  const pay = async () => {
    setPaying(true);
    try {
      const start = await createPayment({ kind: deposit ? 'deposit' : 'job', jobId: j.id });
      if (start.type === 'redirect') { window.location.assign(start.url); return; }
      toast('Card payments open here once Stripe Elements is enabled (Blaze plan).', 'shield');
    } catch (e) { toast(errorText(e), 'shield'); }
    setPaying(false);
  };

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div className="stack-sm" style={{ gap: 6 }}><Link to="/dashboard" className="small">← My jobs</Link>
          <div className="row"><h1>Job {j.jobNo || '(numbering…)'}</h1><StatusBadge status={j.status} /></div>
          <p className="muted">{`${j.brand} ${j.model} ${j.appliance.toLowerCase()}`.trim()} · {j.address}, {j.suburb}</p></div>
        {jobs.length > 1 && (
          <select className="in" style={{ width: 'auto' }} aria-label="Choose a job" value={j.id} onChange={e => nav(`/track/${e.target.value}`)}>
            {jobs.map(x => <option key={x.id} value={x.id}>{x.jobNo} · {x.appliance}</option>)}
          </select>
        )}
      </div>

      {j.status === 'cancelled' ? <div className="banner warn"><Icon name="x" size={18} /> This job was cancelled. Contact us if you still need help.</div> : (
        <div className="card"><div className="timeline">{steps.map(([k, l], i) => {
          const st = i < prog ? 'done' : i === prog ? 'on' : '';
          const when = k === 'confirmed' ? (j.confirmedSlot ? `${dayLabel(j.confirmedSlot.date)}, ${j.confirmedSlot.window}` : 'Pending') : tl(k)?.at ? fmtDT(tl(k)!.at) : 'Pending';
          return (
            <div key={k} className="tl-step">
              <div className="tl-top"><span className={`tl-dot ${st}`}><Icon name={i < prog ? 'check' : i === prog ? (i === 3 ? 'wrench' : 'clock') : 'check'} size={16} /></span>{i < 4 && <span className={`tl-bar ${i < prog ? 'done' : ''}`} />}</div>
              <strong className="small" style={st ? undefined : { color: 'var(--ink-2)' }}>{l}</strong><span className="small muted">{when}</span>
            </div>);
        })}</div></div>
      )}

      <div className="split">
        <div className="stack" style={{ gap: 24 }}>
          <div className="card stack">
            <div className="between"><h3>Your technician</h3>{j.status === 'in_progress' && <span className="pill ok"><Icon name="clock" size={14} /> On site since {fmtTime(tl('in_progress')?.at)}</span>}</div>
            {j.technicianName ? (
              <>
                <div className="row" style={{ gap: 16, flexWrap: 'nowrap' }}><Avatar name={j.technicianName} size={56} />
                  <div style={{ flex: 1, minWidth: 0 }}><h3>{j.technicianName}</h3>{tech && <span className="small muted">★ {tech.rating} · {tech.role} · {tech.years} years</span>}</div></div>
                {j.confirmedSlot && <div className="banner info"><Icon name="calendar" size={18} /> Appointment {dayLabel(j.confirmedSlot.date)}, {j.confirmedSlot.window}</div>}
              </>
            ) : (
              <>
                <div className="banner info"><Icon name="users" size={18} /> We’re matching the right technician for your {j.appliance.toLowerCase()}. You’ll be notified as soon as one is assigned.</div>
                <div className="stack-sm"><span className="small muted">Your preferred times</span>
                  <div className="row" style={{ gap: 8 }}>{j.slots.map((s, i) => <span key={i} className="pill">{ORDINAL[i]}: {dayLabel(s.date)} · {s.window}</span>)}</div></div>
              </>
            )}
          </div>
          <div className="card stack-sm"><h3>Fault details</h3><p className="muted">{j.fault}</p>
            {j.errorCode && <span className="pill bad" style={{ alignSelf: 'flex-start' }}>Error code {j.errorCode}</span>}
            {photos.length ? <div className="thumbs">{photos.map((p, i) => <a key={i} href={p} target="_blank" rel="noreferrer" className="thumb photo-link" style={{ backgroundImage: `url("${p}")` }} aria-label={`Photo ${i + 1}`} />)}</div>
              : j.photoCount ? <span className="small muted">{j.photoCount} photo{j.photoCount > 1 ? 's' : ''} on file with the office.</span> : null}
          </div>
        </div>
        <div className="stack" style={{ gap: 24 }}>
          <div className="card stack-sm"><h3>Activity &amp; notifications</h3>
            {msgs.length ? msgs.map(n => (
              <div key={n.id} className="row" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}><IBox icon={CH[n.channel]?.[1] ?? 'bell'} />
                <div style={{ flex: 1, minWidth: 0 }}><span className="small">{n.text}</span>
                  <div className="row small muted" style={{ gap: 6 }}>{n.channels.map(c => <span key={c} className="pill" style={{ padding: '0 8px' }}>{CH[c]?.[0]}</span>)}{fmtDT(n.at)}</div></div>
              </div>
            )) : <p className="small muted">Notifications about this job will appear here.</p>}
          </div>
          <div className="card stack-sm"><h3>Parts &amp; payment</h3>
            {(j.parts || []).map((p, i) => <div key={i} className="between"><span className="muted">{p.name}{p.qty > 1 ? ` × ${p.qty}` : ''}</span><strong>{money2(p.qty * p.unit)}</strong></div>)}
            <div className="between"><span className="muted">Call-out &amp; diagnosis</span><strong>{money2(j.payment.callOut)}</strong></div>
            {j.payment.depositPaidAt && <div className="between"><span className="muted">Deposit paid</span><strong>− {money2(j.payment.depositReceived ?? j.payment.deposit)}</strong></div>}
            <hr className="divider" />
            <div className="between"><strong>{j.status === 'completed' ? 'Total' : 'Estimated total'}</strong><strong style={{ fontSize: 20 }}>{money2(jobTotal(j))}</strong></div>
            {paidNow && <div className="between"><span className="muted">Paid amount</span><strong data-testid="paid-amount">{money2(paidNow.paid)}</strong></div>}
            {paidNow && paidNow.balance > 0 && <div className="between"><span className="muted">Balance due</span><span className="pill warn">{money2(paidNow.balance)}</span></div>}
            {j.payment.status === 'paid' ? <span className="pill ok" style={{ alignSelf: 'flex-start' }}>Paid · thank you</span>
              : deposit ? <><div className="banner warn"><Icon name="package" size={18} /> A deposit of {money2(due)} is needed to order parts.</div>
                  <button className="btn pri block" onClick={pay} disabled={paying}>{paying ? 'Opening secure payment…' : `Pay ${money2(due)} deposit`}</button></>
              : j.status === 'completed' ? <><button className="btn pri block" onClick={pay} disabled={paying}>{paying ? 'Opening secure payment…' : `Pay ${money2(due)} securely`}</button>
                  <span className="small muted">Already paid? Our office confirms payments within one business day.</span></>
              : <span className="small muted">You’ll pay securely online once the repair is complete.</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
