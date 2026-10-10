/**
 * QR redirect — printed on every technician’s business card as https://<domain>/qr
 * Detects the phone and sends it to the right store; desktops get the web app.
 */
import { onRequest } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import { db, nowNZ } from './admin';

const APP_STORE_URL = defineString('APP_STORE_URL', { default: 'https://apps.apple.com/nz/app/easy-appliances/id0000000000' });
const PLAY_STORE_URL = defineString('PLAY_STORE_URL', { default: 'https://play.google.com/store/apps/details?id=nz.easyappliances.app' });
const WEB_URL = defineString('WEB_URL', { default: 'https://easyappliances.web.app' });

export function storeFor(userAgent: string): 'ios' | 'android' | 'web' {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && ua.includes('mobile'))) return 'ios';
  if (ua.includes('android')) return 'android';
  return 'web';
}

export const qr = onRequest(async (req, res) => {
  const target = storeFor(req.get('user-agent') ?? '');
  const url = target === 'ios' ? APP_STORE_URL.value() : target === 'android' ? PLAY_STORE_URL.value() : WEB_URL.value();
  // Scan analytics for the report (which card / technician drove installs).
  await db.collection('qrScans').add({ at: nowNZ(), target, tech: String(req.query.t ?? '') }).catch(() => undefined);
  res.set('Cache-Control', 'no-store').redirect(302, url);
});
