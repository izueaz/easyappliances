/**
 * Import FIRST in command-line scripts (seed, set-role) — before './admin'.
 *  --emulator  → point the Admin SDK at the local emulators (no need to set env vars by hand on Windows)
 *  The project id is read from .firebaserc so the Admin SDK works against the emulators without credentials.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

if (process.argv.includes('--emulator')) {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
}
if (!process.env.GCLOUD_PROJECT && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
  try {
    const rc = JSON.parse(readFileSync(join(__dirname, '..', '..', '.firebaserc'), 'utf8')) as { projects?: { default?: string } };
    process.env.GCLOUD_PROJECT = rc.projects?.default ?? 'easy-appliances-dev';
  } catch {
    process.env.GCLOUD_PROJECT = 'easy-appliances-dev';
  }
}

export const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
