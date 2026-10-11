/**
 * Opens a payment from core's createPayment() and brings the customer back into the app afterwards.
 *  - Live: the Stripe TEST Payment Link opens in a Chrome tab (padlock + address bar, Google Pay works) via the website's
 *    /app-pay page. After paying, Stripe sends the tab to /payment-complete, which opens easyappliances://payment-complete;
 *    Android then closes the tab and Expo Router shows our own app/payment-complete.tsx screen.
 *  - Emulator: the in-app demo checkout (no Stripe link configured).
 * Nothing reaches Firestore from Stripe on Spark; the office confirms the payment.
 */
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { DEMO_PAY_PREFIX } from './core-setup';
import { WEB_URL } from './env';

export const RETURN_URL = 'easyappliances://payment-complete';
export interface PayFor { kind: 'job' | 'deposit' | 'order'; id: string; ref: string }

// The returning link normally opens the confirmation screen through Expo Router; this is the safety net if it didn't.
let landedAt = 0;
export const markPaymentLanded = () => { landedAt = Date.now(); };

/** 'demo' = in-app demo opened · 'returned' = paid and back in the app · 'closed' = the customer closed the tab. */
export async function openPayment(url: string, pay: PayFor): Promise<'demo' | 'returned' | 'closed'> {
  if (url.startsWith(DEMO_PAY_PREFIX)) {
    const params = Object.fromEntries(url.slice(DEMO_PAY_PREFIX.length + 1).split('&')
      .map(kv => kv.split('=').map(decodeURIComponent) as [string, string]));
    router.push({ pathname: '/customer/pay-demo', params });
    return 'demo';
  }
  const start = `${WEB_URL}/app-pay?to=${encodeURIComponent(url)}&kind=${pay.kind}&id=${encodeURIComponent(pay.id)}&ref=${encodeURIComponent(pay.ref)}`;
  const opened = Date.now();
  const res = await WebBrowser.openAuthSessionAsync(start, RETURN_URL);
  if (res.type !== 'success') return 'closed';
  setTimeout(() => {
    if (landedAt < opened) router.push({ pathname: '/payment-complete', params: { kind: pay.kind, id: pay.id, ref: pay.ref } });
  }, 800);
  return 'returned';
}

export const PAID_LATER = 'Closed the payment page? If you finished paying, our office confirms it within one business day and you’ll get a notification. Otherwise tap Pay again.';
