/* F01 Landing & storefront */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { useStore } from '../../data/store';
import { OPEN } from '../../lib/domain';
import { EXPO_GO_URL } from '../../lib/env';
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
  // The same address as the printed technician cards: /app sends Android phones to the current app download.
  const appPage = `${window.location.origin}/app`;
  const androidUrl = settings.androidAppUrl?.trim() || appPage;
  const iosUrl = settings.iosAppUrl?.trim() || appPage;
  const expoUrl = EXPO_GO_URL;
  const [qrs, setQrs] = useState({ android: '', ios: '', expo: '' });
  useEffect(() => {
    const opts = { width: 300, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } };
    let alive = true;
    Promise.all([
      QRCode.toDataURL(androidUrl, opts),
      QRCode.toDataURL(iosUrl, opts),
      expoUrl ? QRCode.toDataURL(expoUrl, opts) : Promise.resolve(''),
    ])
      .then(([android, ios, expo]) => { if (alive) setQrs({ android, ios, expo }); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [androidUrl, iosUrl, expoUrl]);
  return (
    <>
      <section className="hero"><div className="hero-in">
        <div className="stack" style={{ gap: 22 }}>
          <span className="pill" style={{ background: '#EAF2FF', color: '#23447F', alignSelf: 'flex-start' }}><Icon name="shield" size={14} style={{ color: '#23447F' }} /> Auckland’s appliance repair specialists</span>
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
        {/* Animated WebP (1 MB) for every current browser; the original GIF (5.5 MB) only for browsers without WebP. */}
        <div className="hero-photo" style={{ aspectRatio: '1 / 1', background: '#B9CCE6' }}>
          <picture>
            <source srcSet="/img/hero-easy-appliances.webp" type="image/webp" />
            <img src="/img/hero-easy-appliances.gif" width={600} height={600} fetchPriority="high"
              alt="Easy Appliances — a washing machine, fridge and oven ready for repair"
              style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', borderRadius: 20 }} />
          </picture>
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
        <div className="card" style={{ background: '#23447F', border: 0, color: '#fff', display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap', padding: 40 }}>
          <div className="stack" style={{ flex: 1, minWidth: 260 }}>
            <h2 style={{ color: '#fff' }}>Get the app — scan to download</h2>
            <p style={{ color: '#C5DBFE' }}>Point your phone’s camera at the code to install Easy Appliances. Book, track and pay for repairs from anywhere.</p>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <Link className="btn sec" to="/app" style={{ textDecoration: 'none' }}>Android ›</Link>
              <Link className="btn out" to="/app" style={{ textDecoration: 'none' }}>iPhone ›</Link>
            </div>
            <span className="small" style={{ color: '#C5DBFE' }}>On a phone? Tap a button instead.</span>
          </div>
          <div className="row" style={{ gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to="/app" aria-label="Get the Easy Appliances app for Android" style={{ background: '#fff', color: '#23447F', borderRadius: 16, padding: 16, textAlign: 'center', textDecoration: 'none' }} data-testid="home-app-qr-android">
              {qrs.android ? <img src={qrs.android} alt={`Android QR code for ${androidUrl}`} width={140} height={140} style={{ display: 'block' }} /> : <Icon name="qr" size={140} />}
              <div className="small" style={{ color: '#5B6B82', marginTop: 6, fontWeight: 600 }}>Android</div>
            </Link>
            <Link to="/app" aria-label="Get the Easy Appliances app for iPhone" style={{ background: '#fff', color: '#23447F', borderRadius: 16, padding: 16, textAlign: 'center', textDecoration: 'none' }} data-testid="home-app-qr-ios">
              {qrs.ios ? <img src={qrs.ios} alt={`iPhone QR code for ${iosUrl}`} width={140} height={140} style={{ display: 'block' }} /> : <Icon name="qr" size={140} />}
              <div className="small" style={{ color: '#5B6B82', marginTop: 6, fontWeight: 600 }}>iPhone</div>
            </Link>
            {expoUrl && (
              <a href={expoUrl} aria-label="Open the Easy Appliances developer preview in Expo Go" style={{ background: '#fff', color: '#23447F', borderRadius: 16, padding: 16, textAlign: 'center', textDecoration: 'none' }} data-testid="home-app-qr-expo">
                {qrs.expo ? <img src={qrs.expo} alt={`Expo Go QR code for ${expoUrl}`} width={140} height={140} style={{ display: 'block' }} /> : <Icon name="qr" size={140} />}
                <div className="small" style={{ color: '#5B6B82', marginTop: 6, fontWeight: 600 }}>Expo Go preview</div>
              </a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
