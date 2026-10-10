/** Wipe the emulators and load the seed data, so every run starts from the same state (EA-1049, SO-2322 next). */
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { WEB_DIR } from './helpers';

const PROJECT = 'easy-appliances-dev';

export default async function globalSetup() {
  const up = await fetch('http://127.0.0.1:8080/').then(() => true, () => false);
  if (!up) throw new Error('The Firestore emulator is not running. Start it from the repo root with: npm run emulators');
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  execSync('npm run seed', { cwd: resolve(WEB_DIR, '..'), stdio: 'inherit' });
}
