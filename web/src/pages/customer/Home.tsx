/* F01 Landing & storefront */
import { Link } from 'react-router-dom';
import { useStore } from '../../data/store';
import { OPEN, imgUrl, bg } from '../../lib/domain';
import { money } from '../../lib/format';
import { Icon, type IconName } from '../../ui/Icon';
import { IBox, Loading, StatusBadge } from '../../ui/kit';
import { ProductCard } from './ProductCard';

const FIX: Array<[IconName, string, string]> = [
  ['washer', 'Washing machines', 'Leaks, drainage, spin & error codes'], ['fridge', 'Fridges & freezers', 'Cooling, ice build-up, seals'],
  ['oven', 'Ovens & cooktops', 'Elements, thermostats, ignition'], ['dishwasher', 'Dishwashers', 'Cleaning, pumps, door latches'],
  ['microwave', 'Microwaves', 'Power, turntable, door switches'],
];
const HOW: Array<[IconName, string, string]> = [
  ['camera', 'Log your fault', 'Describe the problem and upload up to 10 photos (5 MB each).'],
  ['calendar', 'Pick 3 visit times', 'Choose your preferred slots — we confirm the best match.'],
  ['bell', 'Get instant updates', 'Assignment, appointment and parts updates in the app and by email.'],
  ['shield', 'Track & pay securely', 'Follow your job live and pay online after the repair.'],
];

export default function Home() {
  const { products, productsLoading, jobs, settings } = useStore();
  const feat = products.filter(p => p.published).slice(0, 4);
  const active = jobs.find(OPEN);
  return (
    <>
      <section className="hero"><div className="hero-in">
        <div className="stack" style={{ gap: 22 }}>
          <span className="pill" style={{ background: 'var(--primary-dark)', color: '#C5DBFE', alignSelf: 'flex-start' }}><Icon name="shield" size={14} /> Auckland’s appliance repair specialists</span>
          <h1>Appliance repairs, booked in minutes — not days.</h1>
          <p className="lead">Log a fault 24/7 with photos, choose three preferred visit times and track your technician in real time. No more waiting 48 hours for an email reply.</p>
          <div className="row">
            <Link className="btn sec" to="/book" style={{ textDecoration: 'none' }}><Icon name="wrench" size={18} /> Book a repair</Link>
            <Link className="btn out" to="/shop" style={{ textDecoration: 'none' }}>Shop appliances</Link>
          </div>
          <div className="row" style={{ gap: 36, paddingTop: 8 }}>
            <div className="stat"><b>24/7</b><span>online booking</span></div>
            <div className="stat"><b>&lt; 2 min</b><span>to log a fault</span></div>
            <div className="stat"><b>4.9 ★</b><span>from 1,200+ customers</span></div>
          </div>
        </div>
        <div className="hero-photo" style={bg(imgUrl('hero-technician'))} role="img" aria-label="Technician servicing a washing machine">
          <div className="card hero-card stack-sm" style={{ padding: 16 }}>
            {active ? (
              <>
                <div className="between"><span className="over">Your job {active.jobNo}</span><StatusBadge status={active.status} /></div>
                <strong>{active.appliance} — {active.fault.slice(0, 40)}…</strong>
                <Link className="btn pri sm" to={`/track/${active.id}`} style={{ textDecoration: 'none' }}>Track live</Link>
              </>
            ) : (
              <div className="row" style={{ gap: 10 }}><IBox icon="clock" /><div><strong>Average first response</strong><div className="small muted">18 minutes via the online portal</div></div></div>
            )}
          </div>
        </div>
      </div></section>

      <section className="section"><div className="wrap stack" style={{ gap: 28 }}>
        <div className="stack-sm"><span className="over">What we fix</span><h2>Repairs for every appliance in your home</h2></div>
        <div className="grid g5">{FIX.map(([i, t, d]) => (
          <div key={t} className="card stack-sm" style={{ padding: 20 }}><IBox icon={i} size={52} /><h3>{t}</h3><p className="muted small">{d}</p>
            <Link to="/book" className="small">Call-out from {money(settings.callOutFee)} ›</Link></div>
        ))}</div>
      </div></section>

      <section className="section" style={{ background: 'var(--card)' }}><div className="wrap stack" style={{ gap: 28 }}>
        <div className="stack-sm"><span className="over">How it works</span><h2>From fault to fixed in four steps</h2></div>
        <div className="grid g4">{HOW.map(([i, t, d], n) => (
          <div key={t} className="stack-sm"><div className="row" style={{ gap: 10 }}><span className="av" style={{ width: 36, height: 36 }}>{n + 1}</span><Icon name={i} size={22} /></div><h3>{t}</h3><p className="muted">{d}</p></div>
        ))}</div>
      </div></section>

      <section className="section"><div className="wrap stack" style={{ gap: 28 }}>
        <div className="between"><div className="stack-sm"><span className="over">Shop</span><h2>New &amp; certified refurbished appliances</h2></div>
          <Link className="btn out" to="/shop" style={{ textDecoration: 'none' }}>View all products</Link></div>
        {productsLoading ? <Loading /> : feat.length
          ? <div className="grid g4">{feat.map(p => <ProductCard key={p.id} p={p} />)}</div>
          : <div className="card empty">No products are published yet. Office staff can add them under Admin › Products.</div>}
      </div></section>

      <section className="wrap" style={{ paddingBottom: 64 }}>
        <div className="card" style={{ background: 'var(--primary-dark)', border: 0, color: '#fff', display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap', padding: 40 }}>
          <div className="stack" style={{ flex: 1, minWidth: 260 }}>
            <h2 style={{ color: '#fff' }}>Get the Easy Appliances app</h2>
            <p style={{ color: '#C5DBFE' }}>Book repairs, track your technician and get notifications on Android (iOS to follow). Scan the QR code on any technician’s card to get the app.</p>
          </div>
          <div style={{ background: '#fff', color: '#23447F', borderRadius: 16, padding: 16, textAlign: 'center' }}><Icon name="qr" size={120} /><div className="small" style={{ color: '#5B6B82' }}>Coming soon</div></div>
        </div>
      </section>
    </>
  );
}
