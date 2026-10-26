/**
 * /app — the address printed as a QR code on technician cards (Spark has no /qr function).
 * Android phones go straight to the current app download link (settings/business.androidAppUrl, set by an admin in
 * Settings, so the printed code never changes). Everyone else sees the website option and a printable QR card.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import QRCode from 'qrcode';
import type { BusinessSettings } from '@shared/types';
import { db } from '../../lib/firebase';
import { Icon } from '../../ui/Icon';
import { Loading } from '../../ui/kit';

const isAndroid = () => /Android/i.test(navigator.userAgent);
const safeLink = (u?: string) => (u && /^https:\/\/[^\s<>"]+$/.test(u) ? u : '');

export default function GetApp() {
  const [appUrl, setAppUrl] = useState<string | null>(null);   // null = still loading
  const [qr, setQr] = useState('');
  const pageUrl = `${window.location.origin}/app`;
  const android = isAndroid();

  useEffect(() => {
    getDoc(doc(db, 'settings/business'))
      .then(s => setAppUrl(safeLink((s.data() as BusinessSettings | undefined)?.androidAppUrl)))
      .catch(() => setAppUrl(''));
  }, []);
  useEffect(() => { if (android && appUrl) window.location.replace(appUrl); }, [android, appUrl]);
  useEffect(() => {
    QRCode.toDataURL(pageUrl, { width: 480, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } }).then(setQr).catch(() => setQr(''));
  }, [pageUrl]);

  if (appUrl === null || (android && appUrl)) return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
      {appUrl ? <><h2>Opening the app download…</h2><a className="btn pri" href={appUrl} style={{ textDecoration: 'none' }}>Download the Android app</a></> : <Loading />}
    </div></section>
  );

  return (
    <section className="wrap page"><div className="grid g2" style={{ gap: 24, maxWidth: 960, margin: '0 auto', alignItems: 'start' }}>
      <div className="card stack no-print">
        <h1>The Easy Appliances app</h1>
        <p style={{ color: '#FFFFFF' }}>Book repairs with photos, track your technician live, pay securely and shop appliances — on your phone.</p>
        {android
          ? <div className="banner info"><Icon name="clock" size={18} /> The Android app download is being prepared. Use the website for now — it works on your phone too.</div>
          : <div className="banner info"><Icon name="phone" size={18} /> The app is available for Android. On an iPhone or a computer, use the website — it does everything the app does.</div>}
        <Link className="btn pri block" to="/" style={{ textDecoration: 'none' }}>Use the website</Link>
        {appUrl && <a className="btn out block" href={appUrl} style={{ textDecoration: 'none' }}>Android download link</a>}
      </div>
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }} data-testid="qr-card">
        <strong style={{ color: '#FFFFFF' }}>Scan to get the app</strong>
        {qr ? <img src={qr} alt={`QR code for ${pageUrl}`} width={240} height={240} /> : <div style={{ width: 240, height: 240 }} />}
        <span className="small" style={{ color: '#FFFFFF' }}>{pageUrl.replace(/^https?:\/\//, '')}</span>
        <div className="stack-sm" style={{ width: '100%' }}>
          <div style={{ color: '#FFFFFF' }}>Point your Android phone’s camera at the code to install Easy Appliances.</div>
          <div style={{ color: '#FFFFFF' }}>Book, track and pay for repairs from anywhere.</div>
        </div>
        <button className="btn out no-print" type="button" onClick={() => window.print()} style={{ color: '#FFFFFF' }}><Icon name="qr" size={16} style={{ color: '#FFFFFF' }} /> Print this card</button>
      </div>
    </div></section>
  );
}
