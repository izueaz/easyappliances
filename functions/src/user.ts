/**
 * Account administration on a TRUSTED COMPUTER (Admin SDK + server key). Never runs in the browser.
 *
 *   npm run user -- create <email> [--name "Full Name"]                         --emulator | --yes
 *       New account with a random password nobody sees. The person sets their own password with
 *       “Forgot password?” or the admin’s “Send password reset email”. Then give a role with set-role.
 *   npm run user -- update <old email> [--email <new email>] [--password]      --emulator | --yes
 *       --password on its own asks for the new password privately (recommended).
 *       --password <value> also works but leaves the password in your shell history.
 *       Also updates users/, customers/ and open jobs’ customerEmail for that person.
 *   npm run user -- sync                                                        --emulator | --yes
 *       Creates missing users/{uid} profiles for every existing account (run once after upgrading).
 *   npm run user -- show <email>                                                --emulator | --yes
 */
import './script-env';
import { randomBytes } from 'crypto';
import { auth, db } from './admin';
import { askHidden, displayName, ensureProfiles, findUser, requireTarget, roleOf } from './accounts';

const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(`--${name}`); if (i < 0) return undefined; const v = args[i + 1]; return v && !v.startsWith('--') ? v : ''; };
const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && ['email', 'password', 'name', 'password-env'].includes(args[i - 1].slice(2))));

function usage(): never {
  console.error('Usage:\n  npm run user -- create <email> [--name "Full Name"] --emulator|--yes\n  npm run user -- update <old email> [--email <new>] [--password] --emulator|--yes\n  npm run user -- sync --emulator|--yes\n  npm run user -- show <email> --emulator|--yes');
  process.exit(1);
}

async function create(email: string, target: string) {
  const existing = await findUser(email);
  if (existing) {
    console.log(`[${target}] ${email} already exists (uid ${existing.uid}, role ${roleOf(existing)}). Nothing created.`);
    for (const c of await ensureProfiles(existing)) console.log(`  - ${c}`);
    return;
  }
  const name = flag('name') || email.split('@')[0];
  // A random password that is never shown: the person sets their own via the password-reset email.
  const u = await auth.createUser({ email, displayName: name, password: randomBytes(24).toString('base64url'), emailVerified: false });
  console.log(`[${target}] Created ${email} (uid ${u.uid}) as a customer, with an unknown random password.`);
  for (const c of await ensureProfiles(u)) console.log(`  - ${c}`);
  console.log('  Next: give a role if needed (npm run set-role -- <email> <role>), then the person chooses a password with');
  console.log('  “Forgot password?” on the sign-in page, or an admin clicks “Send password reset email” in Admin › Settings.');
}

async function update(oldEmail: string, target: string) {
  const u = await findUser(oldEmail);
  if (!u) { console.error(`[${target}] No account for ${oldEmail}.`); process.exit(1); }
  const newEmail = flag('email');
  const pwFlag = flag('password');
  if (newEmail === undefined && pwFlag === undefined && !flag('password-env')) { console.error('Nothing to change: pass --email <new email> and/or --password.'); process.exit(1); }
  if (newEmail !== undefined && !/^\S+@\S+\.\S+$/.test(newEmail)) { console.error('--email needs a valid email address.'); process.exit(1); }

  let password: string | undefined;
  const pwEnv = flag('password-env');
  if (pwEnv) {
    // For automated runs: read the password from an environment variable (never on the command line or in output).
    password = process.env[pwEnv];
    if (!password) { console.error(`Environment variable ${pwEnv} is empty.`); process.exit(1); }
  } else if (pwFlag !== undefined) {
    if (pwFlag) { password = pwFlag; console.warn('Warning: a password typed on the command line stays in your shell history. Prefer --password on its own.'); }
    else {
      password = await askHidden(`New password for ${oldEmail}: `);
      if ((await askHidden('Type it again: ')) !== password) { console.error('The passwords do not match. Nothing changed.'); process.exit(1); }
    }
    if (password.length < 8) { console.error('Use at least 8 characters. Nothing changed.'); process.exit(1); }
  }

  const summary: string[] = [];
  await auth.updateUser(u.uid, { ...(newEmail ? { email: newEmail, emailVerified: true } : {}), ...(password ? { password } : {}) });
  if (newEmail) summary.push(`sign-in email: ${oldEmail} → ${newEmail}`);
  if (password) summary.push('password: changed (not shown)');
  if (newEmail) {
    const userRef = db.doc(`users/${u.uid}`);
    if ((await userRef.get()).exists) { await userRef.update({ email: newEmail }); summary.push('users profile email updated'); }
    const custRef = db.doc(`customers/${u.uid}`);
    if ((await custRef.get()).exists) { await custRef.update({ email: newEmail }); summary.push('customer profile email updated'); }
    const jobs = await db.collection('jobs').where('customerId', '==', u.uid).get();
    const open = jobs.docs.filter(d => !['completed', 'cancelled'].includes(d.get('status')));
    for (const d of open) await d.ref.update({ customerEmail: newEmail });
    if (open.length) summary.push(`customerEmail updated on ${open.length} open job(s)`);
  }
  await auth.revokeRefreshTokens(u.uid);
  summary.push('signed out on all devices (must sign in again)');
  console.log(`[${target}] Updated ${displayName(u)} (uid ${u.uid}, role ${roleOf(u)}):`);
  for (const s of summary) console.log(`  - ${s}`);
}

async function sync(target: string) {
  let n = 0, changed = 0, page: string | undefined;
  do {
    const res = await auth.listUsers(1000, page);
    for (const u of res.users) { n++; const c = await ensureProfiles(u); if (c.length) { changed++; console.log(`  ${u.email ?? u.uid}: ${c.join('; ')}`); } }
    page = res.pageToken;
  } while (page);
  console.log(`[${target}] Checked ${n} account(s); ${changed} updated.`);
}

async function show(email: string, target: string) {
  const u = await findUser(email);
  if (!u) { console.log(`[${target}] No account for ${email}.`); return; }
  const p = (await db.doc(`users/${u.uid}`).get()).data();
  console.log(`[${target}] ${u.email} · uid ${u.uid} · role ${roleOf(u)} · profile ${p ? (p.active === false ? 'DEACTIVATED' : 'active') : 'missing'} · Auth ${u.disabled ? 'disabled' : 'enabled'}`);
}

async function main() {
  const [cmd, who] = positional;
  if (!cmd) usage();
  const target = requireTarget();
  if (cmd === 'create' && who) return create(who, target);
  if (cmd === 'update' && who) return update(who, target);
  if (cmd === 'sync') return sync(target);
  if (cmd === 'show' && who) return show(who, target);
  usage();
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
