/* B07 Communications log (+ customer enquiries from Help & support) */
import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import type { MessageChannel } from '@shared/types';
import { db } from '../../lib/firebase';
import { useStore } from '../../data/store';
import { BACKEND_MODE } from '../../lib/env';
import { CH, MSTAT } from '../../lib/domain';
import { fmtDate, fmtTime, today } from '../../lib/format';
import { IBox, Kpi, Loading, PageHead } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import type { IconName } from '../../ui/Icon';

const TPL: Array<[IconName, string, string, string]> = [
  ['message', 'Booking received', 'When a request is submitted', 'booking_received'], ['bell', 'Technician assigned', 'When the office assigns', 'technician_assigned'],
  ['wrench', 'Status updates', 'Repair started / parts / completed', 'status_change'], ['package', 'Deposit request', 'Before ordering parts', 'deposit_request'],
  ['mail', 'Invoice & payment', 'Invoice reminders and receipts', 'payment_received'], ['cart', 'Shop orders', 'Order placed, confirmed and delivery updates', 'order_update'],
];

export default function Comms() {
  const { messages, enquiries, loading } = useStore();
  const toast = useToast();
  const [ch, setCh] = useState<MessageChannel | 'all'>('all');
  const [tab, setTab] = useState<'log' | 'enquiries'>('log');
  const list = messages.filter(m => ch === 'all' || m.channel === ch);
  const td = messages.filter(m => String(m.at).slice(0, 10) === today()).length;
  const failed = messages.filter(m => m.status === 'failed').length;
  const rate = messages.length ? ((100 * (messages.length - failed)) / messages.length).toFixed(1) : '—';
  const openEnq = enquiries.filter(e => e.status === 'open');
  const closeEnq = async (id: string) => { try { await updateDoc(doc(db, 'enquiries', id), { status: 'closed' }); toast('Enquiry closed'); } catch (e) { toast(errorText(e), 'shield'); } };
  const channels: Array<[MessageChannel | 'all', string]> = [['all', 'All channels'], ['inapp', 'In-app'], ['email', 'Email'], ...(BACKEND_MODE === 'blaze' ? [['sms', 'SMS'], ['push', 'Push']] as Array<[MessageChannel, string]> : [])];

  return (
    <>
      <PageHead title="Communications" sub="Every notification sent — logged per customer, job and order — and messages from customers" />
      <div className="stack" style={{ gap: 20 }}>
        <div className="grid g4">
          <Kpi icon="message" label="Sent today" value={td} />
          <Kpi icon="check" label="Delivery rate" value={`${rate}%`} tone="ok" />
          <Kpi icon="users" label="Customers reached" value={new Set(messages.map(m => m.customerId)).size} />
          <Kpi icon="mail" label="Open enquiries" value={openEnq.length} delta={openEnq.length ? 'Reply within 4 business hours' : ''} tone={openEnq.length ? 'warn' : ''} />
        </div>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'log'} className={tab === 'log' ? 'on' : ''} onClick={() => setTab('log')}>Notification log</button>
          <button role="tab" aria-selected={tab === 'enquiries'} className={tab === 'enquiries' ? 'on' : ''} onClick={() => setTab('enquiries')}>Customer enquiries ({openEnq.length})</button>
        </div>
        {tab === 'log' ? (
          <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
            <div className="card pad0">
              <div className="card-h"><div className="row" style={{ gap: 8 }}>{channels.map(([k, l]) => <button key={k} className={`chip ${ch === k ? 'on' : ''}`} aria-pressed={ch === k} onClick={() => setCh(k)}>{l}</button>)}</div><span className="small muted">{list.length} messages</span></div>
              <div className="tbl-wrap"><table className="t"><thead><tr><th>Sent</th><th>Channel</th><th>Recipient</th><th>Ref</th><th>Message</th><th>Status</th></tr></thead><tbody>
                {loading.messages ? <tr><td colSpan={6}><Loading /></td></tr> : list.slice(0, 100).map(m => (
                  <tr key={m.id}><td className="tnum" style={{ whiteSpace: 'nowrap' }}>{fmtDate(m.at)}<span className="sub">{fmtTime(m.at)}</span></td>
                    <td><span className="pill info">{CH[m.channel]?.[0] ?? m.channel}</span></td><td><strong>{m.recipient}</strong><span className="sub">{m.to}</span></td>
                    <td className="tnum">{m.jobNo || m.orderNo || '—'}</td><td style={{ minWidth: 220 }}>{m.text}</td>
                    <td><span className={`pill ${MSTAT[m.status] ?? ''}`}>{m.status[0].toUpperCase() + m.status.slice(1)}</span></td></tr>
                ))}
                {!loading.messages && !list.length && <tr><td colSpan={6} className="empty">No messages on this channel yet.</td></tr>}
              </tbody></table></div>
            </div>
            <div className="card stack-sm panel"><h3>Automatic notifications</h3>
              <p className="small muted">{BACKEND_MODE === 'spark' ? 'Sent from the app when staff or technicians act: an in-app alert plus an email (EmailJS) when the customer allows it.' : 'Sent by Cloud Functions when a job or order changes.'} Counts show messages sent with each template.</p>
              {TPL.map(([i, n, d, k]) => <div key={k} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon={i} size={32} /><div style={{ flex: 1, minWidth: 0 }}><strong className="small">{n}</strong><span className="sub">{d}</span></div><span className="pill">{messages.filter(m => m.template === k).length}</span></div>)}
            </div>
          </div>
        ) : (
          <div className="card pad0"><div className="tbl-wrap"><table className="t"><thead><tr><th>Received</th><th>From</th><th>Subject</th><th>Message</th><th>Status</th><th /></tr></thead><tbody>
            {enquiries.map(e => (
              <tr key={e.id}><td style={{ whiteSpace: 'nowrap' }}>{fmtDate(e.at)}<span className="sub">{fmtTime(e.at)}</span></td>
                <td><strong>{e.name}</strong><span className="sub"><a href={`mailto:${e.email}?subject=${encodeURIComponent('Re: ' + e.subject)}`}>{e.email}</a></span></td>
                <td><strong>{e.subject}</strong>{e.jobNo && <span className="sub">{e.jobNo}</span>}</td><td style={{ minWidth: 240 }}>{e.message}</td>
                <td><span className={`pill ${e.status === 'open' ? 'warn' : 'ok'}`}>{e.status === 'open' ? 'Open' : 'Closed'}</span></td>
                <td>{e.status === 'open' && <button className="btn out sm" onClick={() => closeEnq(e.id)}>Mark done</button>}</td></tr>
            ))}
            {!enquiries.length && <tr><td colSpan={6} className="empty">No messages from customers yet.</td></tr>}
          </tbody></table></div></div>
        )}
      </div>
    </>
  );
}
