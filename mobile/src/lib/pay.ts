/**
 * Opens a payment from core's createPayment(): the Stripe TEST Payment Link in an in-app browser tab, or — emulator
 * only — the in-app demo checkout. Nothing reaches Firestore from Stripe on Spark; the office confirms the payment.
 */
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { DEMO_PAY_PREFIX } from './core-setup';

/** Resolves 'browser' once the Stripe tab is closed, or 'demo' after opening the emulator stand-in. */
export async function openPayment(url: string): Promise<'browser' | 'demo'> {
  if (url.startsWith(DEMO_PAY_PREFIX)) {
    const params = Object.fromEntries(url.slice(DEMO_PAY_PREFIX.length + 1).split('&')
      .map(kv => kv.split('=').map(decodeURIComponent) as [string, string]));
    router.push({ pathname: '/customer/pay-demo', params });
    return 'demo';
  }
  await WebBrowser.openBrowserAsync(url);
  return 'browser';
}

export const PAID_LATER = 'Finished paying? Our office confirms payments within one business day and you’ll get a notification.';
