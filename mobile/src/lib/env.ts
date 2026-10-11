/**
 * Settings from mobile/.env.* (see .env.example). Expo inlines each `process.env.EXPO_PUBLIC_*` reference at build
 * time, so every variable must be written out in full here. Everything is PUBLIC — no secrets.
 */
const e = process.env;

export const USE_EMULATOR = e.EXPO_PUBLIC_USE_EMULATOR === 'true';
export const EMULATOR_HOST = e.EXPO_PUBLIC_EMULATOR_HOST || '10.0.2.2';

export const firebaseConfig = {
  apiKey: e.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: e.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: e.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: e.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: e.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: e.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const cloudinary = { cloudName: e.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '', uploadPreset: e.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? '' };
export const emailjs = { publicKey: e.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '', serviceId: e.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '', templateId: e.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID ?? '' };
export const stripeLinks = { repair: e.EXPO_PUBLIC_STRIPE_LINK_REPAIR ?? '', shop: e.EXPO_PUBLIC_STRIPE_LINK_SHOP ?? '' };
export const ALLOW_LIVE_STRIPE = e.EXPO_PUBLIC_STRIPE_ALLOW_LIVE === 'true';

/** The live website — used for links such as "open the admin console". */
export const WEB_URL = 'https://easyappliances-c437c.web.app';

if (!firebaseConfig.projectId) {
  throw new Error('Firebase is not configured: copy mobile/.env.example to mobile/.env.development and fill it in.');
}
