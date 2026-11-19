/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_EMULATOR?: string;
  readonly VITE_EMULATOR_HOST?: string;
  readonly VITE_BACKEND_MODE?: string;
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_FUNCTIONS_REGION?: string;
  readonly VITE_CLOUDINARY_CLOUD_NAME?: string;
  readonly VITE_CLOUDINARY_UPLOAD_PRESET?: string;
  readonly VITE_EMAILJS_PUBLIC_KEY?: string;
  readonly VITE_EMAILJS_SERVICE_ID?: string;
  readonly VITE_EMAILJS_TEMPLATE_ID?: string;
  readonly VITE_STRIPE_LINK_REPAIR?: string;
  readonly VITE_STRIPE_LINK_SHOP?: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  /** Temporary Expo Go tunnel URL (exp://...). When set, the site shows a developer-preview QR. */
  readonly VITE_EXPO_GO_URL?: string;
  /** Older alias for VITE_EXPO_GO_URL. */
  readonly VITE_EXPO_URL?: string;
  /** Must be exactly 'true' before a live (non-test) Stripe Payment Link is accepted. Leave unset while in Sandbox. */
  readonly VITE_STRIPE_ALLOW_LIVE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
