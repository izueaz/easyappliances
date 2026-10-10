/**
 * Import FIRST in command-line scripts (seed, set-role, user, live-accounts) — before './admin'.
 *  --emulator  → point the Admin SDK at the local emulators (project id from .firebaserc "default").
 *  otherwise   → the LIVE project, using the server key (service-account JSON). The key must live OUTSIDE the repo:
 *                 default  %USERPROFILE%\.secrets\easy-appliances\serviceAccount.json
 *                 or set   GOOGLE_APPLICATION_CREDENTIALS to its full path.
 */
import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { join, resolve, sep } from 'path';

const REPO = resolve(__dirname, '..', '..');
export const DEFAULT_KEY = join(homedir(), '.secrets', 'easy-appliances', 'serviceAccount.json');

if (process.argv.includes('--emulator')) {
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
}

export const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

if (usingEmulator) {
  if (!process.env.GCLOUD_PROJECT) {
    try {
      const rc = JSON.parse(readFileSync(join(REPO, '.firebaserc'), 'utf8')) as { projects?: { default?: string } };
      process.env.GCLOUD_PROJECT = rc.projects?.default ?? 'easy-appliances-dev';
    } catch { process.env.GCLOUD_PROJECT = 'easy-appliances-dev'; }
  }
} else {
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && existsSync(DEFAULT_KEY)) process.env.GOOGLE_APPLICATION_CREDENTIALS = DEFAULT_KEY;
  const key = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!key || !existsSync(key)) {
    console.error(`No server key found. Save the service-account JSON as ${DEFAULT_KEY}\n(or set GOOGLE_APPLICATION_CREDENTIALS to its path). Never put it inside the project folder.`);
    process.exit(1);
  }
  if (resolve(key).toLowerCase().startsWith(REPO.toLowerCase() + sep)) {
    console.error(`Refusing to use a server key stored inside the repository (${key}).\nMove it to ${DEFAULT_KEY} — it must never be near the web app or git.`);
    process.exit(1);
  }
}
