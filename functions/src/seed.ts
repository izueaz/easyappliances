/**
 * Seed Firestore with the same sample data the hosted prototype uses.
 *   Emulator:  npm run seed -- --emulator        (or from the repo root: npm run seed)
 *   Real project (careful!): GOOGLE_APPLICATION_CREDENTIALS=key.json npm run seed -- --yes
 * With the Auth emulator it also creates sign-in accounts whose uids match the seed data (password below).
 */
import './script-env';
import { readFileSync } from 'fs';
import { join } from 'path';
import { auth, db } from './admin';
import { ensureProfiles } from './accounts';
import type { Role } from './shared/types';

export const DEMO_PASSWORD = 'Passw0rd!';

async function seedAuthUsers(customers: Array<{ id: string; name?: unknown; email?: unknown }>, technicians: Array<{ id: string; name?: unknown }>) {
  const users: Array<{ uid: string; email: string; displayName: string; role: Role | null }> = [
    ...customers.map(c => ({ uid: c.id, email: String(c.email), displayName: String(c.name), role: null })),
    ...technicians.map(t => ({ uid: t.id, email: `${t.id.replace('tech-', '')}@easyappliances.test`, displayName: String(t.name), role: 'technician' as Role })),
    { uid: 'staff-mere', email: 'mere@easyappliances.test', displayName: 'Mere (office)', role: 'staff' },
    { uid: 'admin-rapheal', email: 'admin@easyappliances.test', displayName: 'Rapheal (admin)', role: 'admin' },
  ];
  for (const u of users) {
    await auth.deleteUser(u.uid).catch(() => undefined);
    await auth.createUser({ uid: u.uid, email: u.email, displayName: u.displayName, password: DEMO_PASSWORD, emailVerified: true });
    if (u.role) await auth.setCustomUserClaims(u.uid, { role: u.role });
    await ensureProfiles(await auth.getUser(u.uid));   // users/{uid} profile (active)
  }
  return users;
}

async function main() {
  const live = !process.env.FIRESTORE_EMULATOR_HOST;
  if (live && !process.argv.includes('--yes')) {
    console.error('Refusing to seed a real project without --yes. Start the emulator and pass --emulator, or pass --yes.');
    process.exit(1);
  }
  type Doc = Record<string, unknown> & { id: string };
  const seed = JSON.parse(readFileSync(join(__dirname, '..', '..', 'seed', 'seed.json'), 'utf8')) as Record<string, Doc[]>;
  if (live) {
    // Sample customers have realistic addresses that may belong to real people: never let the live site email them.
    // example.com is reserved (RFC 2606) and cannot receive mail.
    for (const c of seed.customers ?? []) c.email = `${String(c.email).split('@')[0]}@example.com`;
    for (const m of seed.messages ?? []) if (m.channel === 'email' && typeof m.to === 'string') m.to = `${m.to.split('@')[0]}@example.com`;
  }
  const emailOf = new Map((seed.customers ?? []).map(c => [c.id, String(c.email)]));
  const batch = db.batch(); let n = 0;
  for (const [collection, docs] of Object.entries(seed)) {
    for (const { id, ...data } of docs) {
      if (collection === 'jobs') {
        // Internal notes go to jobs/{id}/internal (customers cannot read it); inline photos are prototype-only.
        const { notes, photos: _photos, ...job } = data as Record<string, unknown> & { notes?: Array<Record<string, unknown>> };
        const customerEmail = emailOf.get(String(job.customerId));
        batch.set(db.collection(collection).doc(id), { ...job, photoUrls: [], ...(customerEmail ? { customerEmail } : {}) }); n++;
        for (const note of notes ?? []) { batch.set(db.collection(`jobs/${id}/internal`).doc(), note); n++; }
        continue;
      }
      batch.set(db.collection(collection).doc(id), data); n++;
    }
  }
  batch.set(db.doc('counters/jobs'), { next: 1049 });
  batch.set(db.doc('counters/orders'), { next: 2322 });
  await batch.commit();
  console.log(`Seeded ${n} documents${live ? ' into the LIVE project' : ' into the emulator'}.`);

  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    const users = await seedAuthUsers(seed.customers ?? [], seed.technicians ?? []);
    console.log(`Created ${users.length} emulator sign-ins (password ${DEMO_PASSWORD}):`);
    for (const u of users) console.log(`  ${(u.role ?? 'customer').padEnd(10)} ${u.email}`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
