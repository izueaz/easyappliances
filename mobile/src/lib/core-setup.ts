/** Wires the shared app logic (/core — the same code the website uses) to this app's Firebase and settings. */
import { configureCore } from '@core/runtime';
import { ALLOW_LIVE_STRIPE, USE_EMULATOR, cloudinary, emailjs, stripeLinks } from './env';
import { auth, db } from './firebase';

configureCore({
  db, auth,
  config: { useEmulator: USE_EMULATOR, dev: __DEV__, allowLiveStripe: ALLOW_LIVE_STRIPE, cloudinary, emailjs, stripeLinks },
  // No browser here: no /pay/demo page and no canvas photo copies. Photos and payments use the real (test) services.
  platform: {},
});
