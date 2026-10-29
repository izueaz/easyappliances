/**
 * Settings from mobile/.env.* (see .env.example). Expo inlines each `process.env.EXPO_PUBLIC_*` reference at build
 * time ONLY where process.env.EXPO_PUBLIC_X is written out in full (an alias such as const e = process.env works in
 * development but is empty in a release build). Everything is PUBLIC — no secrets.
 */
import { Platform } from 'react-native';

export const USE_EMULATOR = process.env.EXPO_PUBLIC_USE_EMULATOR === 'true';

/**
 * Where the Firebase Emulator Suite is reachable from this device:
 *  - an explicit EXPO_PUBLIC_EMULATOR_HOST wins (a real phone on the LAN, e.g. 192.168.1.20);
 *  - otherwise pick the right loopback per platform — Android emulators see the host PC at 10.0.2.2,
 *    while the iOS simulator shares the Mac's network and uses localhost.
 */
const EXPLICIT_EMULATOR_HOST = process.env.EXPO_PUBLIC_EMULATOR_HOST?.trim();
export const EMULATOR_HOST = EXPLICIT_EMULATOR_HOST || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');

// Firebase registers a separate app per platform; an iOS build should use its own App ID when provided.
const FIREBASE_APP_ID = process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '';
const FIREBASE_APP_ID_IOS = process.env.EXPO_PUBLIC_FIREBASE_APP_ID_IOS ?? '';

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: Platform.OS === 'ios' && FIREBASE_APP_ID_IOS ? FIREBASE_APP_ID_IOS : FIREBASE_APP_ID,
};

export const cloudinary = { cloudName: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '', uploadPreset: process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? '' };
export const emailjs = { publicKey: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '', serviceId: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '', templateId: process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID ?? '' };
export const stripeLinks = { repair: process.env.EXPO_PUBLIC_STRIPE_LINK_REPAIR ?? '', shop: process.env.EXPO_PUBLIC_STRIPE_LINK_SHOP ?? '' };
export const ALLOW_LIVE_STRIPE = process.env.EXPO_PUBLIC_STRIPE_ALLOW_LIVE === 'true';

/** The live website — used for links such as "open the admin console". */
export const WEB_URL = 'https://easyappliances-c437c.web.app';

if (!firebaseConfig.projectId) {
  throw new Error('Firebase is not configured: copy mobile/.env.example to mobile/.env.development and fill it in.');
}
