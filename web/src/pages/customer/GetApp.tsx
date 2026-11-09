/**
 * /app — the address printed as a QR code on technician cards (Spark has no /qr function).
 * Android phones go straight to the current app download link (settings/business.androidAppUrl);
 * iPhones go to settings/business.iosAppUrl when set. Everyone else sees the website option and a printable QR card.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import QRCode from 'qrcode';
import type { BusinessSettings } from '@shared/types';
import { db } from '../../lib/firebase';
import { EXPO_GO_URL } from '../../lib/env';
import { Icon } from '../../ui/Icon';
import { Loading } from '../../ui/kit';

const isAndroid = () => /Android/i.test(navigator.userAgent);
const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
const safeLink = (u?: string) => (u && /^https:\/\/[^\s<>"]+$/.test(u) ? u : '');

export default function GetApp() {
  const [appUrl, setAppUrl] = useState<string | null>(null);   // null = still loading
  const [iosUrl, setIosUrl] = useState<string | null>(null);
  const [qr, setQr] = useState('');
  const [previewQr, setPreviewQr] = useState('');
  const pageUrl = `${window.location.origin}/app`;
  const android = isAndroid();
  const ios = isIOS();

  useEffect(() => {
    getDoc(doc(db, 'settings/business'))
      .then(s => {
        const d = s.data() as BusinessSettings | undefined;
        setAppUrl(safeLink(d?.androidAppUrl));
        setIosUrl(safeLink(d?.iosAppUrl));
      })
      .catch(() => { setAppUrl(''); setIosUrl(''); });
  }, []);
  useEffect(() => { if (android && appUrl) window.location.replace(appUrl); }, [android, appUrl]);
  useEffect(() => { if (ios && iosUrl) window.location.replace(iosUrl); }, [ios, iosUrl]);
  useEffect(() => {
    QRCode.toDataURL(pageUrl, { width: 480, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } }).then(setQr).catch(() => setQr(''));
  }, [pageUrl]);
  useEffect(() => {
    if (!EXPO_GO_URL) return;
    QRCode.toDataURL(EXPO_GO_URL, { width: 480, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } }).then(setPreviewQr).catch(() => setPreviewQr(''));
  }, []);

  if (appUrl === null || iosUrl === null || (android && appUrl) || (ios && iosUrl)) return (
    <section className="wrap page"><div className="card stack" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
      {appUrl === null || iosUrl === null ? <Loading /> : <>
        <h2>Opening the app…</h2>
        {android && appUrl && <a className="btn pri" href={appUrl} style={{ textDecoration: 'none' }}>Download the Android app</a>}
        {ios && iosUrl && <a className="btn pri" href={iosUrl} style={{ textDecoration: 'none' }}>Open the App Store</a>}
      </>}
    </div></section>
  );

  return (
    <section className="wrap page"><div className="grid g2" style={{ gap: 24, maxWidth: 960, margin: '0 auto', alignItems: 'start' }}>
      <div className="card stack no-print">
        <h1>The Easy Appliances app</h1>
        <p className="muted">Book repairs with photos, track your technician live, pay securely and shop appliances?" on your phone.</p>
        {ios
          ? <div className="banner info"><Icon name="phone" size={18} /> On iPhone, use the website for now?" it does everything the app does.</div>
          : android
            ? <div className="banner info"><Icon name="clock" size={18} /> The Android app download is being prepared. Use the website for now?" it works on your phone too.</div>
            : <div className="banner info"><Icon name="phone" size={18} /> The app is available for Android. On an iPhone or a computer, use the website?" it does everything the app does.</div>}
        <Link className="btn pri block" to="/" style={{ textDecoration: 'none' }}>Use the website</Link>
        {appUrl && <a className="btn out block" href={appUrl} style={{ textDecoration: 'none' }}>Android download link</a>}
        {iosUrl && <a className="btn out block" href={iosUrl} style={{ textDecoration: 'none' }}>iPhone / App Store link</a>}
      </div>
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }} data-testid="qr-card">
        <strong>Scan to get the app</strong>
        {qr ? <img src={qr} alt={`QR code for ${pageUrl}`} width={240} height={240} /> : <div style={{ width: 240, height: 240 }} />}
        <span className="small muted">{pageUrl.replace(/^https?:\/\//, '')}</span>
        <div className="stack-sm" style={{ width: '100%' }}>
          <div className="small">Point your Android phone?Ts camera at the code to install Easy Appliances.</div>
          <div className="small muted">Book, track and pay for repairs from anywhere.</div>
        </div>
        <button className="btn out no-print" type="button" onClick={() => window.print()}><Icon name="qr" size={16} /> Print this card</button>
      </div>
    </div>
    {EXPO_GO_URL && (
      <div className="card stack no-print" style={{ maxWidth: 520, margin: '24px auto 0', alignItems: 'center', textAlign: 'center' }} data-testid="expo-go-card">
        <span className="over">Developer preview</span>
        <strong>Open in Expo Go</strong>
        {previewQr ? <img src={previewQr} alt={`Expo Go QR code for ${EXPO_GO_URL}`} width={240} height={240} /> : <div style={{ width: 240, height: 240 }} />}
        <span className="small muted" style={{ wordBreak: 'break-all' }}>{EXPO_GO_URL}</span>
        <p className="small muted">Temporary: this works only while the development tunnel is running. Scan with Expo Go on Android or iPhone.</p>
        <a className="btn out" href={EXPO_GO_URL} style={{ textDecoration: 'none' }}>Open in Expo Go</a>
      </div>
    )}
    </section>
  );
}
