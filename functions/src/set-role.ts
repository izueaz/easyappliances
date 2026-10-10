/**
 * Set a user's role claim (customer | technician | staff | admin) with the Admin SDK.
 * On the Spark plan this replaces the setUserRole callable — run it from a trusted machine, never a browser.
 *   Emulator:      npm run set-role -- mere@easyappliances.test staff --emulator
 *   Real project:  $env:GOOGLE_APPLICATION_CREDENTIALS="key.json"; npm run set-role -- someone@x.nz admin --yes
 */
import './script-env';
import { auth } from './admin';
import type { Role } from './shared/types';

const ROLES: Role[] = ['customer', 'technician', 'staff', 'admin'];

async function main() {
  const [who, role] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!who || !ROLES.includes(role as Role)) {
    console.error(`Usage: npm run set-role -- <email|uid> <${ROLES.join('|')}> [--emulator | --yes]`);
    process.exit(1);
  }
  const live = !process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (live && !process.argv.includes('--yes')) {
    console.error('Refusing to change a role in the LIVE project without --yes (or pass --emulator).');
    process.exit(1);
  }
  const user = who.includes('@') ? await auth.getUserByEmail(who) : await auth.getUser(who);
  await auth.setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), role });
  await auth.revokeRefreshTokens(user.uid);       // the new role applies at next sign-in
  console.log(`${user.email ?? user.uid} is now ${role}${live ? ' (LIVE project)' : ' (emulator)'}. They must sign in again.`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
