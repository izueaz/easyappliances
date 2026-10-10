/**
 * Give an account a role (customer | technician | staff | admin). Roles are Auth custom claims — the ONLY way to
 * set them is this script (Admin SDK) on a trusted computer; the security rules never let a browser change a role.
 * Also creates the matching profile records (users/, technicians/ or customers/) — see accounts.ts.
 *   Emulator:      npm run set-role -- mere@easyappliances.test staff --emulator
 *   Live project:  npm run set-role -- someone@example.com admin --yes
 */
import './script-env';
import { auth } from './admin';
import { ROLES, ensureProfiles, findUser, requireTarget, roleOf } from './accounts';
import type { Role } from './shared/types';

async function main() {
  const [who, role] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!who || !ROLES.includes(role as Role)) {
    console.error(`Usage: npm run set-role -- <email|uid> <${ROLES.join('|')}> [--emulator | --yes]`);
    process.exit(1);
  }
  const target = requireTarget();
  const user = await findUser(who);
  if (!user) {
    console.error(`No account for ${who} in the ${target} project. Create it first: npm run user -- create ${who} ${target === 'live' ? '--yes' : '--emulator'}`);
    process.exit(1);
  }
  const before = roleOf(user);
  // Keep other claims; a customer has no role claim (same default as the rules).
  const { role: _old, ...otherClaims } = user.customClaims ?? {};
  await auth.setCustomUserClaims(user.uid, role === 'customer' ? (Object.keys(otherClaims).length ? otherClaims : null) : { ...otherClaims, role });
  await auth.revokeRefreshTokens(user.uid);       // the new role applies at their next sign-in
  const changes = await ensureProfiles(await auth.getUser(user.uid));
  console.log(`[${target}] ${user.email ?? user.uid}: role ${before} → ${role}${before === role ? ' (unchanged)' : ''}. They must sign in again.`);
  for (const c of changes) console.log(`  - ${c}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
