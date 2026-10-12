/* B03 Job detail */
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../../data/store';
import { jobAmount, markPaid, notifyUser, paidSummary, requestDeposit } from '../../services';
import { BACKEND_MODE } from '../../lib/env';
import { CH, STATUS, jobPhotos, jobTotal } from '../../lib/domain';
import { ago, fmtDT, money2 } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon } from '../../ui/Icon';
import { Avatar, FieldError, Loading, PageHead, StatusBadge } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import { AssignPanel } from './AssignPanel';
import { NotesCard, PartsCard, StatusActions } from './JobWork';

export default function AdminJob() {
  const { id } = useParams();
  const { jobs, customers, technicians, messages, loading } = useStore();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const [msg, setMsg] = useState('');
  const [deposit, setDeposit] = useState('');
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const j = jobs.find(x => x.id === id);
  if (!j) return loading.jobs ? <Loading /> : <div className="card empty">Job not found. <Link to="/admin/requests">Back to requests</Link></div>;
  const c = customers.find(x => x.id === j.customerId);
  const t = technicians.find(x => x.id === j.technicianId);
  const log = messages.filter(m => m.jobNo === j.jobNo);
  const photos = jobPhotos(j);
  const assigning = params.get('assign') === '1';
  const paid = j.payment.status === 'paid';

  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key); setError('');
    try { await fn(); toast(done); } catch (e) { setError(errorText(e)); } finally { setBusy(''); }
  };
  const depositAmount = parseFloat(deposit.replace(/[^0-9.]/g, '')) || jobAmount(j, true);
  /** The amount typed from the Stripe dashboard, or the amount due if left empty. */
  const receivedOr = (due: number) => parseFloat(received.replace(/[^0-9.]/g, '')) || due;
  const paidNow = paidSummary(jobAmount(j, false), j.payment.amountPaid);

  return (
    <>
      <PageHead title={<>Job {j.jobNo} <StatusBadge status={j.status} /></>}
        sub={`Created ${fmtDT(j.createdAt)} · ${`${j.brand} ${j.model}`.trim() || j.appliance}`}
        actions={<>
          <Link to="/admin/requests" className="btn out" style={{ textDecoration: 'none' }}><Icon name="back" size={16} /> All requests</Link>
          {['new', 'assigned'].includes(j.status) && <button className="btn pri" onClick={() => setParams({ assign: '1' })}>{j.technicianId ? 'Reassign technician' : 'Assign technician'}</button>}
        </>} />
      <StatusActions job={j} staff />
      <div className="split">
        <div className="stack" style={{ gap: 20 }}>
          <div className="card stack-sm"><h3>Fault details</h3>
            <div className="row" style={{ gap: 6 }}><span className="pill info">{j.appliance}</span>{j.brand && <span className="pill">{j.brand} {j.model}</span>}
              {j.errorCode && <span className="pill bad">Error {j.errorCode}</span>}{j.year && <span className="pill">Purchased {j.year}</span>}</div>
            <p className="muted">“{j.fault}”</p>
            {photos.length ? <div className="thumbs">{photos.map((p, i) => <a key={i} href={p} target="_blank" rel="noreferrer" className="thumb photo-link" style={{ backgroundImage: `url("${p}")` }} aria-label={`Photo ${i + 1}`} />)}</div>
              : <span className="small muted">{j.photoCount ? `${j.photoCount} photo(s) recorded (not available in this data).` : 'No photos attached.'}</span>}
          </div>
          <PartsCard job={j} />
          <NotesCard job={j} />
        </div>

        <div className="stack" style={{ gap: 20 }}>
          {assigning && <AssignPanel job={j} onClose={() => setParams({})} />}
          <div className="card stack-sm">
            <div className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><Avatar name={j.customerName} size={48} soft />
              <div><h3>{j.customerName}</h3><span className="small muted">{c ? `${c.type === 'commercial' ? 'Commercial' : 'Residential'} · ${jobs.filter(x => x.customerId === c.id).length} jobs` : ''}</span></div></div>
            {([['phone', `${j.phone} · prefers ${(['email', 'push', 'sms'] as const).filter(k => j.notify?.[k]).map(k => CH[k][0]).join('/') || 'in-app'}`], ['mail', c?.email ?? j.customerEmail ?? '—'], ['pin', `${j.address}, ${j.suburb}`]] as const).map(([i, text]) => (
              <div key={i} className="row small" style={{ gap: 10, flexWrap: 'nowrap' }}><Icon name={i} size={16} className="muted" /><span>{text}</span></div>))}
            <form className="stack-sm" onSubmit={e => { e.preventDefault(); if (msg.trim()) void run('msg', () => notifyUser({ customerId: j.customerId, jobNo: j.jobNo, template: 'manual', text: msg.trim() }).then(() => setMsg('')), 'Update sent to customer'); }}>
              <textarea className="in" style={{ minHeight: 70 }} placeholder={`Update on ${j.jobNo}: …`} aria-label="Message to customer" value={msg} onChange={e => setMsg(e.target.value)} maxLength={1000} />
              <button className="btn sec block" type="submit" disabled={!msg.trim() || busy === 'msg'}>Send update to customer</button>
            </form>
          </div>
          <div className="card stack-sm"><h3>Appointment</h3>
            {j.confirmedSlot ? <><div className="between"><span className="muted">Date</span><strong>{dayLabel(j.confirmedSlot.date)}</strong></div><div className="between"><span className="muted">Window</span><strong>{j.confirmedSlot.window}</strong></div></> : <p className="small muted">Not scheduled yet.</p>}
            {t && <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={t.name} size={32} /><strong style={{ flex: 1 }}>{t.name}</strong><span className="small muted">{t.phone}</span></div>}
          </div>
          <div className="card stack-sm"><h3>Payment</h3>
            <div className="between"><span className="muted">Total</span><strong>{money2(jobTotal(j))}</strong></div>
            {j.payment.deposit != null && <div className="between"><span className="muted">Deposit</span><span>{money2(j.payment.deposit)} · {j.payment.depositPaidAt ? 'received' : 'requested'}</span></div>}
            <div className="between"><span className="muted">Status</span><span className={`pill ${paid ? 'ok' : 'warn'}`} data-testid="payment-status">{paid ? 'Paid' : j.payment.status === 'deposit_requested' ? 'Deposit requested' : 'Unpaid'}</span></div>
            {!paid && BACKEND_MODE === 'spark' && <span className="small muted">Check the payment in the Stripe dashboard (reference {j.jobNo}), then record it here.</span>}
            {j.payment.depositReceived != null && <div className="between"><span className="muted">Deposit received</span><strong>{money2(j.payment.depositReceived)}</strong></div>}
            {paidNow && <div className="between"><span className="muted">Paid amount</span><strong>{money2(paidNow.paid)}</strong></div>}
            {paidNow && paidNow.balance > 0 && <div className="between"><span className="muted">Balance due</span><span className="pill warn">{money2(paidNow.balance)}</span></div>}
            {!paid && j.payment.status === 'deposit_requested' && (
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input className="in" inputMode="decimal" aria-label="Deposit amount received" placeholder={`Received $ (due ${jobAmount(j, true)})`} value={received} onChange={e => setReceived(e.target.value)} />
                <button className="btn sec" disabled={!!busy} onClick={() => run('dep-paid', () => markPaid({ kind: 'deposit', id: j.id, amount: receivedOr(jobAmount(j, true)) }).then(() => setReceived('')), 'Deposit recorded — customer notified')}>Record deposit received</button>
              </div>
            )}
            {!paid && !j.payment.depositPaidAt && j.payment.status !== 'deposit_requested' && !['completed', 'cancelled'].includes(j.status) && (
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input className="in" inputMode="decimal" aria-label="Deposit amount" placeholder={`Deposit $ (default ${jobAmount(j, true)})`} value={deposit} onChange={e => setDeposit(e.target.value)} />
                <button className="btn out" disabled={!!busy} onClick={() => run('dep', () => requestDeposit(j.id, depositAmount), 'Deposit request sent')}>Request deposit</button>
              </div>
            )}
            {!paid && j.status === 'completed' && <>
              <button className="btn out block" disabled={!!busy} onClick={() => run('inv', () => notifyUser({ customerId: j.customerId, jobNo: j.jobNo, template: 'invoice', text: `Invoice for ${j.jobNo}: ${money2(jobAmount(j, false))}. Pay securely online from your job page.` }), 'Invoice sent')}>Send invoice reminder</button>
              <label className="f" htmlFor="job-received">Amount received (from the Stripe dashboard)
                <input className="in" id="job-received" inputMode="decimal" placeholder={`${jobAmount(j, false)}`} value={received} onChange={e => setReceived(e.target.value)} />
              </label>
              <button className="btn pri block" disabled={!!busy} onClick={() => run('paid', () => markPaid({ kind: 'job', id: j.id, amount: receivedOr(jobAmount(j, false)) }).then(() => setReceived('')), 'Payment recorded — customer notified')}>Record payment received ({money2(receivedOr(jobAmount(j, false)))})</button>
            </>}
            {!paid && j.status !== 'completed' && <span className="small muted">The final payment is available once the job is completed.</span>}
            <FieldError msg={error} />
          </div>
          <div className="card stack-sm"><h3>Communication log</h3>
            {log.map(m => (
              <div key={m.id} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><span className="pill info">{CH[m.channel]?.[0]}</span><span className="small" style={{ flex: 1, minWidth: 0 }}>{m.text}</span><span className="small muted" style={{ whiteSpace: 'nowrap' }}>{ago(m.at)}</span></div>
            ))}
            {!log.length && <p className="small muted">Nothing sent yet.</p>}
          </div>
          <div className="card stack-sm"><h3>Timeline</h3>
            {(j.timeline || []).map((x, i) => <div key={i} className="between small"><span>{STATUS[x.status]?.[0] ?? x.status} · {x.by}</span><span className="muted">{fmtDT(x.at)}</span></div>)}
          </div>
        </div>
      </div>
    </>
  );
}
