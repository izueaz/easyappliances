/* F13 Help & support */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection } from 'firebase/firestore';
import type { Enquiry } from '@shared/types';
import { db } from '../../lib/firebase';
import { nowNZ } from '../../lib/time';
import { useAuth } from '../../data/auth';
import { useStore } from '../../data/store';
import { bg, imgUrl } from '../../lib/domain';
import { Icon } from '../../ui/Icon';
import { FieldError, IBox } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

const FAQ: Array<[string, string]> = [
  ['How quickly will a technician be assigned?', 'Most requests are reviewed within 30 minutes during business hours (Mon–Sat, 8 am – 6 pm). You’ll get a notification in your account and by email as soon as a technician and time are confirmed.'],
  ['Can I change or cancel my appointment?', 'Yes — send us a message below (or call) with your job number at least 2 hours before the visit window and we’ll rebook or cancel it for you.'],
  ['Why might I be asked for a deposit?', 'If parts must be ordered from a supplier we may ask for a deposit before ordering. You’ll see the request and amount on your job page.'],
  ['How do I pay?', 'Once the repair is complete, the Pay button on your job page takes you to Stripe’s secure payment page. We never see your card details.'],
  ['Do you service appliances bought elsewhere?', 'Yes — we repair all major brands regardless of where they were bought.'],
];

export default function Help() {
  const { settings: st, me, jobs } = useStore();
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState({ subject: '', jobNo: '', message: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!user) return setError('Please sign in so we can reply to you.');
    if (!d.subject.trim() || d.message.trim().length < 5) return setError('Add a subject and a short message.');
    setError(''); setBusy(true);
    try {
      const enquiry: Enquiry = { at: nowNZ(), customerId: user.uid, name: me?.name ?? user.displayName ?? 'Customer', email: me?.email ?? user.email ?? '',
        subject: d.subject.trim(), jobNo: d.jobNo.trim() || null, message: d.message.trim(), status: 'open' };
      await addDoc(collection(db, 'enquiries'), enquiry);
      setD({ subject: '', jobNo: '', message: '' });
      toast('Message sent — we’ll reply within 4 business hours', 'mail');
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <section className="hero"><div className="wrap stack" style={{ paddingBlock: 56, alignItems: 'center', textAlign: 'center', gap: 16 }}>
        <h1>How can we help?</h1><p style={{ color: '#C5DBFE' }}>Find an answer or get in touch with the Easy Appliances team.</p></div></section>
      <section className="wrap page stack" style={{ gap: 28 }}><div className="split">
        <div className="card stack-sm"><h2>Frequently asked questions</h2>
          {FAQ.map(([q, a], i) => <details key={q} className="faq" open={i === 0}><summary>{q}<Icon name="down" size={18} /></summary><p className="muted" style={{ marginTop: 8 }}>{a}</p></details>)}
        </div>
        <div className="stack" style={{ gap: 24 }}>
          <div className="card pad0"><div className="photo" style={{ aspectRatio: '16/9', borderRadius: 0, ...bg(imgUrl('hero-technician')) }} />
            <div className="stack-sm" style={{ padding: '20px 24px' }}><h3>Talk to our team</h3>
              {([['phone', st.phone, st.hours], ['mail', st.email, 'Replies within 4 business hours']] as const).map(([i, t, x]) => (
                <div key={t} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon={i} /><div><strong>{t}</strong><br /><span className="small muted">{x}</span></div></div>))}
            </div></div>
          <form className="card stack" noValidate onSubmit={e => { e.preventDefault(); void send(); }}><h3>Send us a message</h3>
            {!user && <div className="banner info"><Icon name="user" size={18} /> <span><Link to="/signin" state={{ next: '/help' }}>Sign in</Link> to send a message, or call us.</span></div>}
            <label className="f" htmlFor="h-sub">Subject<input className="in" id="h-sub" value={d.subject} onChange={e => setD({ ...d, subject: e.target.value })} /></label>
            <label className="f" htmlFor="h-job">Job number (optional)
              <input className="in" id="h-job" list="h-jobs" value={d.jobNo} onChange={e => setD({ ...d, jobNo: e.target.value })} placeholder="e.g. EA-1042" />
              <datalist id="h-jobs">{jobs.map(j => <option key={j.id} value={j.jobNo} />)}</datalist></label>
            <label className="f" htmlFor="h-msg">Message<textarea className="in" id="h-msg" maxLength={4000} value={d.message} onChange={e => setD({ ...d, message: e.target.value })} /></label>
            <FieldError msg={error} />
            <button className="btn pri block" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
          </form>
        </div>
      </div></section>
    </>
  );
}
