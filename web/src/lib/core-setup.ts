/** Wires the shared app logic (/core) to this web app: Firebase instances, settings from .env, browser-only helpers. */
import { configureCore } from '@core/runtime';
import { auth, db } from './firebase';
import { USE_EMULATOR, cloudinary, emailjs, stripeLinks } from './env';
import { shrinkToDataUrl } from './local-photo';

configureCore({
  db, auth,
  config: {
    useEmulator: USE_EMULATOR,
    dev: import.meta.env.DEV,
    allowLiveStripe: import.meta.env.VITE_STRIPE_ALLOW_LIVE === 'true',
    cloudinary, emailjs, stripeLinks,
  },
  platform: {
    demoPayUrl: (kind, amount) => `${window.location.origin}/pay/demo?kind=${kind}&amount=${amount}`,
    localPhotoCopy: shrinkToDataUrl,
  },
});
