/**
 * Shared helpers for the admin scripts (set-role, user, seed, live-accounts). Admin SDK only — trusted computer.
 * ensureProfiles() keeps the Firestore profile documents in line with an Auth account and its role:
 *   users/{uid}        name, email, role (display copy of the claim), active — every account
 *   technicians/{uid}  created for technicians if missing (needed to be assigned jobs)
 *   customers/{uid}    created for customers if missing (needed to book)
 */
import type { UserRecord } from 'firebase-admin/auth';
import { auth, db, nowNZ } from './admin';
import type { Customer, Role, Technician } from './shared/types';

export const ROLES: Role[] = ['customer', 'technician', 'staff', 'admin'];

export const roleOf = (u: UserRecord): Role => {
  const r = u.customClaims?.role;
  return r === 'admin' || r === 'staff' || r === 'technician' ? r : 'customer';
};

export const displayName = (u: UserRecord) => u.displayName || (u.email ?? u.uid).split('@')[0];

const initials = (n: string) => n.split(/\s+/).map(x => x[0] ?? '').join('').slice(0, 2).toUpperCase();

/** Create/refresh the profile docs for this account. Returns a list of human-readable changes. */
export async function ensureProfiles(u: UserRecord): Promise<string[]> {
  const role = roleOf(u);
  const name = displayName(u);
  const changes: string[] = [];

  const userRef = db.doc(`users/${u.uid}`);
  const existing = (await userRef.get()).data();
  if (!existing) {
    await userRef.set({ email: u.email ?? '', name, role, active: true, createdAt: nowNZ() });
    changes.push('created users profile (active)');
  } else {
    const patch: Record<string, unknown> = {};
    if (existing.role !== role) patch.role = role;
    if (u.email && existing.email !== u.email) patch.email = u.email;
    if (existing.active === undefined) patch.active = true;
    if (Object.keys(patch).length) { await userRef.update(patch); changes.push(`updated users profile (${Object.keys(patch).join(', ')})`); }
  }

  if (role === 'technician' && !(await db.doc(`technicians/${u.uid}`).get()).exists) {
    const tech: Technician = { name, initials: initials(name), role: 'Technician', years: 0, zone: 'Central', phone: u.phoneNumber ?? '',
      skills: [], rating: 5, firstFixRate: 0, status: 'available', active: true };
    await db.doc(`technicians/${u.uid}`).set(tech);
    changes.push('created technician record (set skills, zone and phone under Admin › Technicians or in Firestore)');
  }
  if (role === 'customer' && !(await db.doc(`customers/${u.uid}`).get()).exists) {
    const customer: Customer = { name, email: u.email ?? '', phone: u.phoneNumber ?? '', address: '', suburb: '', city: 'Auckland', postcode: '',
      type: 'residential', since: nowNZ().slice(0, 10), prefs: { push: true, sms: true, email: true } };
    await db.doc(`customers/${u.uid}`).set(customer);
    changes.push('created customer profile (they add phone and address under Account settings)');
  }
  return changes;
}

export async function findUser(emailOrUid: string): Promise<UserRecord | null> {
  try { return emailOrUid.includes('@') ? await auth.getUserByEmail(emailOrUid) : await auth.getUser(emailOrUid); }
  catch (e) { if ((e as { code?: string }).code === 'auth/user-not-found') return null; throw e; }
}

/** Ask for a password without echoing it. Only works in an interactive terminal. */
export function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error('Run this in an interactive terminal so the password can be typed privately.'));
    process.stdout.write(question);
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    let s = '';
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', onData); process.stdout.write('\n'); return resolve(s); }
        if (c === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (c === '\u007f' || c === '\b') s = s.slice(0, -1); else s += c;
      }
    };
    stdin.on('data', onData);
  });
}

/** Live runs need --yes; emulator runs need --emulator. */
export function requireTarget(): 'emulator' | 'live' {
  const live = !process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (live && !process.argv.includes('--yes')) {
    console.error('Refusing to change the LIVE project without --yes (or pass --emulator to use the local emulators).');
    process.exit(1);
  }
  return live ? 'live' : 'emulator';
}
