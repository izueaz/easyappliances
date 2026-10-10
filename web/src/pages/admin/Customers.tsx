/* B06 Customers */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Customer } from '@shared/types';
import type { WithId } from '../../data/hooks';
import { useStore } from '../../data/store';
import { notifyUser } from '../../services';
import { CH, OPEN, jobTotal } from '../../lib/domain';
import { fmtDate, money } from '../../lib/format';
import { Avatar, Loading, PageHead, Search, StatusBadge } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

export default function Customers() {
  const { customers, jobs, orders, loading } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ type: 'all', q: '' });
  const [selId, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const stats = (c: WithId<Customer>) => {
    const js = jobs.filter(j => j.customerId === c.id); const os = orders.filter(o => o.customerId === c.id);
    const last = [...js.map(j => j.updatedAt), ...os.map(o => o.createdAt)].sort().pop();
    return { jobs: js.length, value: js.filter(j => j.payment.status === 'paid').reduce((a, j) => a + jobTotal(j), 0) + os.filter(o => o.payment.status === 'paid').reduce((a, o) => a + o.total, 0), last, active: js.some(OPEN) };
  };
  const list = customers.filter(c => (f.type === 'all' || c.type === f.type || (f.type === 'active' && stats(c).active)) && (!f.q || `${c.name} ${c.email} ${c.suburb}`.toLowerCase().includes(f.q.toLowerCase())));
  const sel = customers.find(c => c.id === selId) ?? list[0];
  const ss = sel && stats(sel);
  const newThisMonth = customers.filter(c => new Date(c.since).getTime() > Date.now() - 30 * 864e5).length;

  const send = async () => {
    if (!sel || !msg.trim()) return;
    try { await notifyUser({ customerId: sel.id, template: 'manual', text: msg.trim() }); setMsg(''); toast('Message sent'); } catch (e) { toast(errorText(e), 'shield'); }
  };

  return (
    <>
      <PageHead title="Customers" sub={`${customers.length} customers · ${newThisMonth} new this month`} actions={<Search id="cust-q" value={f.q} onChange={q => setF({ ...f, q })} placeholder="Search customers" />} />
      <div className="row" style={{ gap: 8, marginBottom: 20 }}>{[['all', 'All'], ['residential', 'Residential'], ['commercial', 'Commercial'], ['active', 'Has active job']].map(([k, l]) => (
        <button key={k} className={`chip ${f.type === k ? 'on' : ''}`} aria-pressed={f.type === k} onClick={() => setF({ ...f, type: k })}>{l}</button>))}</div>
      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
        <div className="card pad0"><div className="tbl-wrap"><table className="t"><thead><tr><th>Customer</th><th>Type</th><th>Suburb</th><th>Jobs</th><th>Last activity</th><th>Paid value</th></tr></thead><tbody>
          {loading.customers ? <tr><td colSpan={6}><Loading /></td></tr> : list.map(c => { const s = stats(c); return (
            <tr key={c.id} className={`click ${sel?.id === c.id ? 'sel' : ''}`} onClick={() => setSel(c.id)}>
              <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Avatar name={c.name} size={32} soft /><span><strong>{c.name}</strong><span className="sub">{c.email}</span></span></span></td>
              <td><span className={`pill ${c.type === 'commercial' ? 'info' : ''}`}>{c.type === 'commercial' ? 'Commercial' : 'Residential'}</span></td>
              <td>{c.suburb}</td><td className="tnum">{s.jobs}</td><td>{s.last ? fmtDate(s.last) : '—'}</td><td className="tnum">{money(s.value)}</td>
            </tr>); })}
          {!loading.customers && !list.length && <tr><td colSpan={6} className="empty">No customers match.</td></tr>}
        </tbody></table></div></div>
        {sel && ss && (
          <div className="card stack panel">
            <div className="stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}><Avatar name={sel.name} size={64} soft /><h3>{sel.name}</h3>
              <span className="pill">{sel.type === 'commercial' ? 'Commercial' : 'Residential'} · since {new Date(sel.since).toLocaleDateString('en-NZ', { month: 'short', year: 'numeric' })}</span></div>
            {[['Phone', sel.phone], ['Email', sel.email], ['Address', `${sel.address}, ${sel.suburb}`], ['Prefers', (['email', 'push', 'sms'] as const).filter(k => sel.prefs?.[k]).map(k => CH[k][0]).join(', ') || 'In-app']].map(([l, v]) => (
              <div key={l} className="between small"><span className="muted">{l}</span><strong style={{ textAlign: 'right' }}>{v}</strong></div>))}
            <div className="grid g3" style={{ gap: 8 }}>{[[ss.jobs, 'Jobs'], [money(ss.value), 'Lifetime'], [orders.filter(o => o.customerId === sel.id).length, 'Orders']].map(([v, l]) => (
              <div key={String(l)} style={{ background: 'var(--bg)', borderRadius: 10, padding: 10, textAlign: 'center' }}><strong>{v}</strong><br /><span className="small muted">{l}</span></div>))}</div>
            <strong className="small">Recent jobs</strong>
            {jobs.filter(j => j.customerId === sel.id).slice(0, 4).map(j => <div key={j.id} className="between small" role="link" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => nav(`/admin/jobs/${j.id}`)}><span><strong>{j.jobNo}</strong> · {j.appliance}</span><StatusBadge status={j.status} /></div>)}
            {!jobs.some(j => j.customerId === sel.id) && <span className="small muted">No jobs yet.</span>}
            <textarea className="in" style={{ minHeight: 70 }} placeholder={`Message to ${sel.name.split(' ')[0]}…`} aria-label="Message to customer" value={msg} onChange={e => setMsg(e.target.value)} maxLength={1000} />
            <button className="btn sec block" onClick={send} disabled={!msg.trim()}>Send a message</button>
          </div>
        )}
      </div>
    </>
  );
}
