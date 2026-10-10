/**
 * Create the test sign-ins for each role on the LIVE project (run once after `npm run seed -- --yes`).
 * Uids match the seed data (technicians/{uid}, customers/{uid}) so each login sees its own records.
 * Passwords are random and printed ONCE — they are not stored anywhere.
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="..\serviceAccount.json"; npm run live-accounts -- --yes
 * Re-running resets the passwords of these accounts.
 */
import './script-env';
import { randomBytes } from 'crypto';
import { auth } from './admin';
import { ensureProfiles } from './accounts';
import type { Role } from './shared/types';

const ACCOUNTS: Array<{ uid: string; email: string; name: string; role: Role | null }> = [
  { uid: 'admin-demo', email: 'admin@easyappliances.test', name: 'Demo Admin', role: 'admin' },
  { uid: 'staff-mere', email: 'mere@easyappliances.test', name: 'Mere Rangi (office)', role: 'staff' },
  { uid: 'tech-james', email: 'james@easyappliances.test', name: 'James Tane', role: 'technician' },
  { uid: 'tech-hemi', email: 'hemi@easyappliances.test', name: 'Hemi Parata', role: 'technician' },
  { uid: 'tech-sam', email: 'sam@easyappliances.test', name: 'Sam Robinson', role: 'technician' },
  { uid: 'tech-ana', email: 'ana@easyappliances.test', name: 'Ana Lopez', role: 'technician' },
  // A demo customer with the seeded job history. example.com is reserved and never receives mail.
  { uid: 'cust-sarah', email: 'sarah.m@example.com', name: 'Sarah Mitchell', role: null },
];

const password = () => randomBytes(12).toString('base64url');

async function main() {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) { console.error('Use `npm run seed` for the emulator — it creates these accounts already.'); process.exit(1); }
  if (!process.argv.includes('--yes')) { console.error('Refusing to create accounts in the LIVE project without --yes.'); process.exit(1); }
  const rows: string[] = [];
  for (const a of ACCOUNTS) {
    const pw = password();
    const exists = await auth.getUser(a.uid).then(() => true, () => false);
    if (exists) await auth.updateUser(a.uid, { email: a.email, displayName: a.name, password: pw, emailVerified: true });
    else await auth.createUser({ uid: a.uid, email: a.email, displayName: a.name, password: pw, emailVerified: true });
    await auth.setCustomUserClaims(a.uid, a.role ? { role: a.role } : null);
    await ensureProfiles(await auth.getUser(a.uid));
    rows.push(`  ${(a.role ?? 'customer').padEnd(10)} ${a.email.padEnd(28)} ${pw}`);
  }
  console.log('Live test accounts (shown once — save them in a password manager):');
  console.log(rows.join('\n'));
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
