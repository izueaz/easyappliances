/**
 * Platform wiring for the shared app logic (web + Android). Each app calls configureCore() once at start-up with its
 * own Firebase instances and settings; everything in core/ reads them from here. core/ never touches `window`,
 * `import.meta.env` or `process.env`, so the same code runs in the browser and in React Native.
 */
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { PhotoFile } from './types';

export interface CoreConfig {
  /** Running against the local emulators (enables local stand-ins for photos / payments). */
  useEmulator: boolean;
  /** Development build (extra console logging). */
  dev: boolean;
  /** Only true when live (non-test) Stripe links are deliberately allowed. Leave false while in Sandbox. */
  allowLiveStripe: boolean;
  cloudinary: { cloudName: string; uploadPreset: string };
  emailjs: { publicKey: string; serviceId: string; templateId: string };
  stripeLinks: { repair: string; shop: string };
}

export interface CorePlatform {
  /** Emulator-only stand-in for a Stripe Payment Link (the web app serves /pay/demo). */
  demoPayUrl?(kind: 'repair' | 'shop', amount: number): string;
  /** Emulator-only stand-in for Cloudinary: a small data-URL copy of the photo (needs a canvas, so web only). */
  localPhotoCopy?(file: PhotoFile): Promise<string>;
}

interface Runtime { db: Firestore; auth: Auth; config: CoreConfig; platform: CorePlatform }
let current: Runtime | undefined;

export function configureCore(runtime: Runtime): void { current = runtime; }

function rt(): Runtime {
  if (!current) throw new Error('core is not configured: call configureCore() once at app start-up.');
  return current;
}
export const getDb = (): Firestore => rt().db;
export const getAuthInstance = (): Auth => rt().auth;
export const getConfig = (): CoreConfig => rt().config;
export const getPlatform = (): CorePlatform => rt().platform;
