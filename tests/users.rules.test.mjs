// Security-rules tests for user profiles, deactivation and email sync (Spark edition, firestore.rules).
//   cd tests && npm test
import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ea-users', firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
});
after(() => env.cleanup());

const AT = '2026-10-10T09:00:00+13:00';
/** A signed-in user with a role claim and a sign-in email. */
const as = (uid, role, email = `${uid}@x.nz`) => env.authenticatedContext(uid, { ...(role ? { role } : {}), email, email_verified: true }).firestore();
const profile = (uid, role, active = true) => ({ email: `${uid}@x.nz`, name: uid, role, active, createdAt: AT });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const sets = {
      'users/boss': profile('boss', 'admin'), 'users/boss2': profile('boss2', 'admin'),
      'users/mere': profile('mere', 'staff'), 'users/james': profile('james', 'technician'),
      'users/sarah': profile('sarah', 'customer'), 'users/ben': profile('ben', 'customer'),
      'users/gone': profile('gone', 'customer', false), 'users/gonetech': profile('gonetech', 'technician', false),
      'customers/sarah': { name: 'Sarah', email: 'sarah@x.nz', phone: '021', type: 'residential', since: '2024-01-01', prefs: { push: true, sms: true, email: true } },
      'customers/gone': { name: 'Gone', email: 'gone@x.nz', phone: '021', type: 'residential', since: '2024-01-01', prefs: { push: true, sms: true, email: true } },
      'jobs/jg': { customerId: 'gone', technicianId: 'gonetech', status: 'assigned' },
      'jobs/js': { customerId: 'sarah', technicianId: 'james', status: 'assigned' },
      'products/p1': { name: 'Washer', published: true },
    };
    for (const [path, data] of Object.entries(sets)) await setDoc(doc(db, path), data);
  });
});

// ---------------------------------------------------------------- roles can never be self-assigned
test('nobody can change their own role — customer, technician, staff or admin', async () => {
  // each user tries a role they do not have (setting the same value would be a no-op, not a change)
  for (const [uid, role] of [['sarah', 'customer'], ['james', 'technician'], ['mere', 'staff'], ['boss', 'admin']]) {
    for (const target of ['customer', 'technician', 'staff', 'admin'].filter(r => r !== role)) {
      await assertFails(updateDoc(doc(as(uid, role), `users/${uid}`), { role: target }));
    }
  }
});
test('an admin cannot change anyone’s role from the app either (only the script on a trusted computer)', async () => {
  await assertFails(updateDoc(doc(as('boss', 'admin'), 'users/sarah'), { role: 'staff' }));
  await assertFails(updateDoc(doc(as('boss', 'admin'), 'users/sarah'), { role: 'staff', active: true }));
});
test('a user cannot reactivate or deactivate themselves', async () => {
  await assertFails(updateDoc(doc(as('sarah', 'customer'), 'users/sarah'), { active: false }));
  await assertFails(updateDoc(doc(as('gone', 'customer'), 'users/gone'), { active: true }));
});

// ---------------------------------------------------------------- non-admins and other people's profiles
test('non-admins cannot read or change someone else’s profile', async () => {
  for (const [uid, role] of [['sarah', 'customer'], ['james', 'technician'], ['mere', 'staff']]) {
    await assertFails(getDoc(doc(as(uid, role), 'users/ben')));
    await assertFails(updateDoc(doc(as(uid, role), 'users/ben'), { active: false }));
    await assertFails(updateDoc(doc(as(uid, role), 'users/ben'), { email: `${uid}@x.nz` }));
    await assertFails(getDocs(collection(as(uid, role), 'users')));
  }
});
test('staff cannot switch users on or off — only admins', async () => {
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'users/sarah'), { active: false }));
  await assertSucceeds(updateDoc(doc(as('boss', 'admin'), 'users/sarah'), { active: false }));
  await assertSucceeds(updateDoc(doc(as('boss', 'admin'), 'users/gone'), { active: true }));
});
test('an admin cannot deactivate themselves (no lock-out), but can deactivate another admin', async () => {
  await assertFails(updateDoc(doc(as('boss', 'admin'), 'users/boss'), { active: false }));
  await assertSucceeds(updateDoc(doc(as('boss', 'admin'), 'users/boss2'), { active: false }));
});
test('admin lists all users; users read their own profile; nobody deletes profiles', async () => {
  await assertSucceeds(getDocs(collection(as('boss', 'admin'), 'users')));
  await assertSucceeds(getDoc(doc(as('sarah', 'customer'), 'users/sarah')));
  await assertFails(deleteDoc(doc(as('boss', 'admin'), 'users/sarah')));
  await assertFails(deleteDoc(doc(as('sarah', 'customer'), 'users/sarah')));
});

// ---------------------------------------------------------------- deactivated users are blocked everywhere
test('a deactivated customer can read their own profile (to see why) but nothing else', async () => {
  const g = as('gone', 'customer');
  await assertSucceeds(getDoc(doc(g, 'users/gone')));
  await assertFails(getDoc(doc(g, 'customers/gone')));
  await assertFails(getDoc(doc(g, 'jobs/jg')));
  await assertFails(getDocs(query(collection(g, 'jobs'), where('customerId', '==', 'gone'))));
  await assertFails(updateDoc(doc(g, 'customers/gone'), { phone: '+64 291112222' }));
  await assertFails(setDoc(doc(g, 'enquiries/e1'), { at: AT, customerId: 'gone', name: 'G', email: 'gone@x.nz', subject: 'Hi', jobNo: null, message: 'Please help me', status: 'open' }));
});
test('a deactivated technician loses access to their jobs', async () => {
  await assertFails(getDoc(doc(as('gonetech', 'technician'), 'jobs/jg')));
  await assertFails(updateDoc(doc(as('gonetech', 'technician'), 'jobs/jg'), { status: 'in_progress' }));
});
test('a deactivated admin claim gives no admin powers', async () => {
  await env.withSecurityRulesDisabled(async ctx => { await updateDoc(doc(ctx.firestore(), 'users/boss2'), { active: false }); });
  const b2 = as('boss2', 'admin');
  await assertFails(getDocs(collection(b2, 'users')));
  await assertFails(updateDoc(doc(b2, 'users/sarah'), { active: false }));
  await assertFails(getDoc(doc(b2, 'jobs/js')));
});
test('reactivating restores access', async () => {
  await assertFails(getDoc(doc(as('gone', 'customer'), 'customers/gone')));
  await updateDoc(doc(as('boss', 'admin'), 'users/gone'), { active: true });
  await assertSucceeds(getDoc(doc(as('gone', 'customer'), 'customers/gone')));
});
test('an active user without a profile document is not blocked', async () => {
  await assertSucceeds(getDoc(doc(as('newbie', 'customer'), 'products/p1')));
  await assertSucceeds(getDoc(doc(as('ben', 'customer'), 'users/ben')));
});

// ---------------------------------------------------------------- registration and email sync
test('self-registration creates only an active customer profile for the signed-in email', async () => {
  const n = as('newbie', undefined, 'newbie@x.nz');
  await assertFails(setDoc(doc(n, 'users/newbie'), { ...profile('newbie', 'admin') }));
  await assertFails(setDoc(doc(n, 'users/newbie'), { ...profile('newbie', 'customer', false) }));
  await assertFails(setDoc(doc(n, 'users/newbie'), { ...profile('newbie', 'customer'), email: 'someone@else.nz' }));
  await assertFails(setDoc(doc(n, 'users/other'), { ...profile('other', 'customer'), email: 'newbie@x.nz' }));
  await assertSucceeds(setDoc(doc(n, 'users/newbie'), profile('newbie', 'customer')));
});
test('email sync: a user may set their profile email only to their verified sign-in email', async () => {
  const s = as('sarah', 'customer', 'sarah.new@x.nz');
  await assertFails(updateDoc(doc(s, 'users/sarah'), { email: 'anything@x.nz' }));
  await assertSucceeds(updateDoc(doc(s, 'users/sarah'), { email: 'sarah.new@x.nz' }));
  await assertFails(updateDoc(doc(s, 'customers/sarah'), { email: 'anything@x.nz' }));
  await assertSucceeds(updateDoc(doc(s, 'customers/sarah'), { email: 'sarah.new@x.nz' }));
  await assertSucceeds(updateDoc(doc(s, 'customers/sarah'), { phone: '+64 291112222' }));   // other fields unaffected
});
