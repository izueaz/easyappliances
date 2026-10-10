/**
 * Every setting comes from .env files (see web/.env.example). Nothing here is secret:
 * all VITE_ variables are compiled into the public bundle.
 */
export type BackendMode = 'spark' | 'blaze';

const e = import.meta.env;

export const USE_EMULATOR = e.VITE_USE_EMULATOR === 'true';
export const EMULATOR_HOST = e.VITE_EMULATOR_HOST || '127.0.0.1';
export const BACKEND_MODE: BackendMode = e.VITE_BACKEND_MODE === 'blaze' ? 'blaze' : 'spark';
export const FUNCTIONS_REGION = e.VITE_FUNCTIONS_REGION || 'australia-southeast1';

export const firebaseConfig = {
  apiKey: e.VITE_FIREBASE_API_KEY ?? '',
  authDomain: e.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: e.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: e.VITE_FIREBASE_APP_ID ?? '',
};

export const cloudinary = { cloudName: e.VITE_CLOUDINARY_CLOUD_NAME ?? '', uploadPreset: e.VITE_CLOUDINARY_UPLOAD_PRESET ?? '' };
export const emailjs = { publicKey: e.VITE_EMAILJS_PUBLIC_KEY ?? '', serviceId: e.VITE_EMAILJS_SERVICE_ID ?? '', templateId: e.VITE_EMAILJS_TEMPLATE_ID ?? '' };
export const stripeLinks = { repair: e.VITE_STRIPE_LINK_REPAIR ?? '', shop: e.VITE_STRIPE_LINK_SHOP ?? '' };

/** Thrown when a service is called but its .env settings are missing — the message says which ones. */
export class ConfigError extends Error {
  constructor(service: string, vars: string[]) {
    super(`${service} is not configured: set ${vars.join(', ')} in web/.env.development (see web/.env.example).`);
    this.name = 'ConfigError';
  }
}

if (!firebaseConfig.projectId) {
  // Fail loudly at start-up rather than with a confusing Firestore error later.
  throw new ConfigError('Firebase', ['VITE_FIREBASE_PROJECT_ID (and the other VITE_FIREBASE_* values)']);
}
