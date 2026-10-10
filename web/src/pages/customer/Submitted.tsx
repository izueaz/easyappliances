/* F07 Request submitted */
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../../data/store';
import { APPL_ICON } from '../../lib/domain';
import { firstName, money2 } from '../../lib/format';
import { dayLabel } from '../../lib/time';
import { Icon, type IconName } from '../../ui/Icon';
import { IBox, Loading } from '../../ui/kit';
import { NOTIFY_CHANNELS } from './Book';

export default function Submitted() {
  const { id } = useParams();
  const { jobs } = useStore();
  const j = jobs.find(x => x.id === id);
  if (!j) return <section className="wrap page"><Loading label="Saving your request…" /></section>;
  const via = ['In-app', ...NOTIFY_CHANNELS.filter(([k]) => j.notify?.[k]).map(([, l]) => l)].join(', ');
  const facts: Array<[IconName, string, string]> = [
    [APPL_ICON(j.appliance), 'Appliance', `${j.brand} ${j.appliance}`.trim()], ['calendar', 'Preferred slots', j.slots.map(s => dayLabel(s.date)).join(' · ')],
    ['bell', 'Updates via', via], ['shield', 'Call-out fee', `${money2(j.payment.callOut)} after the repair`],
  ];
  return (
    <section className="wrap page stack" style={{ alignItems: 'center', gap: 28 }}>
      <div className="card stack" style={{ maxWidth: 760, width: '100%', alignItems: 'center', textAlign: 'center', padding: '48px 32px', boxShadow: 'var(--shadow-lg)' }}>
        <span className="av" style={{ width: 84, height: 84, background: 'var(--ok)' }}><Icon name="check" size={40} /></span>
        <h1>Request submitted!</h1>
        <p className="muted" style={{ maxWidth: '52ch', fontSize: 16 }}>Thanks {firstName(j.customerName)} — we’ve received your request and our office team will confirm your appointment within 30 minutes.</p>
        <span className="pill info" style={{ fontSize: 15, padding: '8px 18px' }} data-testid="job-number">Job number <strong>{j.jobNo || 'being assigned…'}</strong></span>
        <div className="grid g2" style={{ width: '100%', gap: 12, textAlign: 'left' }}>{facts.map(([i, l, v]) => (
          <div key={l} className="row" style={{ gap: 12, background: 'var(--bg)', borderRadius: 12, padding: 14, flexWrap: 'nowrap' }}><IBox icon={i} /><div style={{ minWidth: 0 }}><span className="small muted">{l}</span><br /><strong>{v}</strong></div></div>
        ))}</div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link className="btn pri" to={`/track/${j.id}`} style={{ textDecoration: 'none' }}>Track my job</Link>
          <Link className="btn out" to="/dashboard" style={{ textDecoration: 'none' }}>Go to my dashboard</Link>
        </div>
      </div>
    </section>
  );
}
