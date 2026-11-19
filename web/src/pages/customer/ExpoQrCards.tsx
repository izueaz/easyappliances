import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Icon } from '../../ui/Icon';

const PLATFORMS = [
  { label: 'Android', testId: 'android' },
  { label: 'iPhone', testId: 'ios' },
] as const;

export function ExpoQrCards({ url, testIdPrefix = 'expo-qr' }: { url: string; testIdPrefix?: string }) {
  const [qr, setQr] = useState('');

  useEffect(() => {
    if (!url) return;
    let alive = true;
    QRCode.toDataURL(url, { width: 300, margin: 1, color: { dark: '#14213D', light: '#FFFFFF' } })
      .then(v => { if (alive) setQr(v); })
      .catch(() => { if (alive) setQr(''); });
    return () => { alive = false; };
  }, [url]);

  if (!url) return null;

  return (
    <div className="row" style={{ gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
      {PLATFORMS.map(p => (
        <a key={p.testId} href={url} aria-label={`Open the Easy Appliances development preview in Expo Go on ${p.label}`}
          style={{ background: '#fff', color: '#23447F', borderRadius: 16, padding: 16, textAlign: 'center', textDecoration: 'none' }}
          data-testid={`${testIdPrefix}-${p.testId}`}>
          {qr ? <img src={qr} alt={`Expo Go QR code for ${p.label}`} width={150} height={150} style={{ display: 'block' }} /> : <Icon name="qr" size={150} />}
          <div className="small" style={{ color: '#5B6B82', marginTop: 6, fontWeight: 600 }}>{p.label}</div>
        </a>
      ))}
    </div>
  );
}
