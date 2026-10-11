/** Wires the shared app logic (/core — the same code the website uses) to this app's Firebase and settings. */
import { configureCore } from '@core/runtime';
import { ALLOW_LIVE_STRIPE, USE_EMULATOR, cloudinary, emailjs, stripeLinks } from './env';
import { auth, db } from './firebase';
import { shrinkToDataUrl } from './photos';

/** In-app address of the emulator-only demo checkout (the phone version of the website's /pay/demo). */
export const DEMO_PAY_PREFIX = 'easyappliances://pay-demo';

configureCore({
  db, auth,
  config: { useEmulator: USE_EMULATOR, dev: __DEV__, allowLiveStripe: ALLOW_LIVE_STRIPE, cloudinary, emailjs, stripeLinks },
  // Emulator-only stand-ins, used when Cloudinary / Stripe links aren't configured — core ignores them in production.
  platform: {
    demoPayUrl: (kind, amount) => `${DEMO_PAY_PREFIX}?kind=${kind}&amount=${amount}`,
    localPhotoCopy: shrinkToDataUrl,
  },
});
