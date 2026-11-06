/* F06 Review & submit — uploads photos, then creates the job (numbered in the same commit). */
import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../data/auth';
import { useBooking } from '../../data/booking';
import { useStore } from '../../data/store';
import { createServiceRequest, newJobId, uploadPhoto } from '../../services';
import { money2, ORDINAL } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon, type IconName } from '../../ui/Icon';
import { Crumb, FieldError, IBox, Stepper } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';
import { BOOK_STEPS } from './Book';

export default function Review() {
  const { draft: d, started, reset } = useBooking();
  const { me, settings } = useStore();
  const { user, verified } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  if (!started || !d.slots.length) return <Navigate to="/book" replace />;
  if (!me || !user) return <section className="wrap page"><div className="card empty">Loading your details…</div></section>;

  const submit = async () => {
    setError('');
    try {
      const jobId = newJobId();
      const photos = [];
      for (let i = 0; i < d.photos.length; i++) {
        setBusy(`Uploading photo ${i + 1} of ${d.photos.length}…`);
        photos.push(await uploadPhoto({ file: d.photos[i].file, jobId, ownerUid: user.uid }));
      }
      setBusy('Submitting your request…');
      const errorCode = (d.fault.match(/\b[EF]\d{1,3}\b/) || [''])[0];
      await createServiceRequest({
        jobId, by: me.name, photos,
        draft: {
          customerId: user.uid, customerName: me.name, phone: me.phone, address: me.address, suburb: me.suburb,
          appliance: d.appliance, brand: d.brand.trim(), model: d.model.trim(), year: d.year.trim(),
          fault: d.fault.trim(), errorCode, slots: d.slots, notify: d.notify,
        },
      });
      reset();
      nav(`/book/submitted/${jobId}`, { replace: true });
    } catch (e) {
      setError(errorText(e)); toast('Your request wasn’t sent — nothing was charged. Please try again.', 'shield');
    } finally { setBusy(''); }
  };

  const sec = (t: string, body: ReactNode) => (
    <><div className="stack-sm"><div className="between"><h3>{t}</h3><Link to="/book">Edit</Link></div>{body}</div><hr className="divider" /></>
  );
  const next: Array<[IconName, string, string]> = [
    ['clipboard', 'Request logged', 'Instant confirmation in your account and by email'], ['users', 'Office review', 'We match a technician — usually within 30 min'],
    ['calendar', 'Time confirmed', 'We confirm one of your preferred slots'], ['bell', 'Live updates', 'Track your job and technician in real time'],
  ];

  return (
    <section className="wrap page stack" style={{ gap: 24 }}>
      <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/">Home</Link> / <Link to="/book">Book a repair</Link> / Review</Crumb><h1>Review &amp; submit</h1>
        <p className="muted">Check everything looks right — you can edit any section before you send it.</p></div>
      <Stepper steps={BOOK_STEPS} active={3} />
      <div className="split">
        <div className="card stack" style={{ gap: 20 }}>
          {sec('Appliance', <div className="grid g4" style={{ gap: 10 }}>{[['Type', d.appliance], ['Brand', d.brand || '—'], ['Model', d.model || '—'], ['Purchased', d.year || '—']].map(([l, v]) => (
            <div key={l} style={{ background: 'var(--bg)', borderRadius: 10, padding: '10px 12px' }}><span className="small muted">{l}</span><br /><strong>{v}</strong></div>))}</div>)}
          {sec('Fault & photos', <><p className="muted">{d.fault}</p>{d.photos.length
            ? <div className="thumbs">{d.photos.map(p => <div key={p.preview} className="thumb" style={{ backgroundImage: `url("${p.preview}")` }} />)}</div>
            : <span className="small muted">No photos attached.</span>}</>)}
          {sec('Preferred visit times', <div className="grid g3" style={{ gap: 10 }}>{d.slots.map((s, i) => (
            <div key={s.date + s.window} className="slot on"><Icon name="calendar" size={18} /><div><strong className="small">{dayLabel(s.date)} · {ORDINAL[i]} choice</strong><br /><span className="small muted">{s.window}</span></div></div>))}</div>)}
          {sec('Contact & address', <div className="stack-sm">{[['Name', me.name], ['Mobile', me.phone], ['Email', me.email], ['Service address', `${me.address}, ${me.suburb}`]].map(([l, v]) => (
            <div key={l} className="between"><span className="muted">{l}</span><strong>{v}</strong></div>))}
            <span className="small muted">Wrong details? Update them in <Link to="/account">account settings</Link>.</span></div>)}
          <label className="row" style={{ gap: 10, fontWeight: 400 }}><input type="checkbox" checked disabled style={{ width: 18, height: 18, accentColor: 'var(--primary)' }} /> I agree to the {money2(settings.callOutFee)} call-out &amp; diagnosis fee, payable after the repair.</label>
          <FieldError msg={error} />
          <div className="between"><Link className="btn out" to="/book" style={{ textDecoration: 'none' }}>Back</Link>
            <button className="btn pri" onClick={submit} disabled={!!busy || !verified}>{busy || 'Submit request'}</button></div>
          {!verified && <div className="banner warn"><Icon name="mail" size={18} /> Verify your email (see the message at the top of the page) to submit your request.</div>}
        </div>
        <div className="stack panel" style={{ gap: 20 }}><div className="card stack-sm"><h3>What happens next</h3>
          {next.map(([i, t, x]) => <div key={t} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon={i} /><div><strong>{t}</strong><br /><span className="small muted">{x}</span></div></div>)}
        </div></div>
      </div>
    </section>
  );
}
