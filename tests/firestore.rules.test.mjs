// Security-rules tests for the BLAZE edition (firestore.blaze.rules) — run against the Firestore emulator.
//   cd tests && npm test            (the Spark edition is tested in spark.rules.test.mjs)
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ea-blaze', firestore: { rules: readFileSync('../firestore.blaze.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'jobs/j1'), { customerId: 'sarah', technicianId: 'james', status: 'assigned', slots: [{ date: '2026-10-09', window: '8:00 – 10:00 am' }] });
    await setDoc(doc(db, 'products/p1'), { name: 'Washer', published: true, price: 999, stock: 3 });
    await setDoc(doc(db, 'products/hidden'), { name: 'Draft', published: false });
    await setDoc(doc(db, 'users/sarah'), { email: 'sarah@x.nz', name: 'Sarah', role: 'customer', active: true });
    await setDoc(doc(db, 'users/ben'), { email: 'ben@x.nz', name: 'Ben', role: 'customer', active: false });   // deactivated
    await setDoc(doc(db, 'jobs/jb'), { customerId: 'ben', technicianId: null, status: 'new' });
  });
});
after(() => env.cleanup());

const as = (uid, role, verified = true) => env.authenticatedContext(uid, { role, email: `${uid}@x.nz`, email_verified: verified }).firestore();
const newJob = (uid) => ({ customerId: uid, status: 'new', technicianId: null, slots: [{ date: '2026-10-10', window: '8:00 – 10:00 am' }], photoCount: 2, fault: 'Leaking from the door seal' });

test('customer reads own job but not someone else’s', async () => {
  await assertSucceeds(getDoc(doc(as('sarah', 'customer'), 'jobs/j1')));
  await assertFails(getDoc(doc(as('ben', 'customer'), 'jobs/j1')));
});
test('customer can create a new request for themselves only', async () => {
  await assertSucceeds(setDoc(doc(as('sarah', 'customer'), 'jobs/new1'), newJob('sarah')));
  await assertFails(setDoc(doc(as('sarah', 'customer'), 'jobs/new2'), newJob('ben')));
  await assertFails(setDoc(doc(as('sarah', 'customer'), 'jobs/new3'), { ...newJob('sarah'), status: 'completed' }));
  await assertFails(setDoc(doc(as('sarah', 'customer'), 'jobs/new4'), { ...newJob('sarah'), photoCount: 11 }));
});
test('blaze: a customer must verify their email before booking; profiles need an international phone', async () => {
  await assertFails(setDoc(doc(as('sarah', 'customer', false), 'jobs/nv'), newJob('sarah')));
  await assertSucceeds(setDoc(doc(as('sarah', 'customer'), 'jobs/nv'), newJob('sarah')));
  const profile = (phone) => ({ name: 'New', email: 'newbie@x.nz', phone, prefs: { push: true, sms: true, email: true } });
  await assertFails(setDoc(doc(as('newbie', 'customer'), 'customers/newbie'), profile('123456789')));
  await assertSucceeds(setDoc(doc(as('newbie', 'customer'), 'customers/newbie'), profile('+64 213301188')));
});
test('assigned technician can update status but not reassign', async () => {
  await assertSucceeds(updateDoc(doc(as('james', 'technician'), 'jobs/j1'), { status: 'in_progress' }));
  await assertFails(updateDoc(doc(as('james', 'technician'), 'jobs/j1'), { technicianId: 'sam' }));
  await assertFails(updateDoc(doc(as('sam', 'technician'), 'jobs/j1'), { status: 'completed' }));
});
test('staff can reassign; customers cannot', async () => {
  await assertSucceeds(updateDoc(doc(as('mere', 'staff'), 'jobs/j1'), { technicianId: 'sam' }));
  await assertFails(updateDoc(doc(as('sarah', 'customer'), 'jobs/j1'), { technicianId: 'sam' }));
});
test('settings: admin-only, and the QR page’s Android link must be https', async () => {
  const admin = as('root', 'admin');
  await assertFails(setDoc(doc(admin, 'settings/business'), { name: 'EA', androidAppUrl: 'javascript:alert(1)' }));
  await assertFails(setDoc(doc(admin, 'settings/business'), { name: 'EA', androidAppUrl: 'http://example.com/a' }));
  await assertSucceeds(setDoc(doc(admin, 'settings/business'), { name: 'EA', androidAppUrl: 'https://expo.dev/a' }));
  await assertFails(setDoc(doc(as('mere', 'staff'), 'settings/business'), { name: 'EA', androidAppUrl: 'https://expo.dev/a' }));
});
test('paid amount: staff may record a sensible amount only; customers never', async () => {
  const s = as('mere', 'staff');
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { payment: { status: 'paid', amountPaid: -1 } }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { payment: { status: 'paid', amountPaid: '10' } }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { payment: { status: 'unpaid', depositReceived: 200000 } }));
  await assertSucceeds(updateDoc(doc(s, 'jobs/j1'), { payment: { status: 'paid', amountPaid: 120.5 } }));
  await assertFails(updateDoc(doc(as('sarah', 'customer'), 'jobs/j1'), { 'payment.amountPaid': 0 }));
});
test('shop: published products are public, orders are server-only', async () => {
  await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'products/p1')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'products/hidden')));
  await assertFails(setDoc(doc(as('sarah', 'customer'), 'orders/o1'), { customerId: 'sarah', total: 1 }));
  await assertFails(updateDoc(doc(as('sarah', 'customer'), 'products/p1'), { price: 1 }));
});
test('internal notes: office + assigned technician only', async () => {
  const note = { by: 'Mere', at: '2026-10-10T09:00:00+13:00', text: 'Gate code 1234' };
  await assertSucceeds(setDoc(doc(as('mere', 'staff'), 'jobs/j1/internal/n1'), note));
  // earlier test re-assigned j1 from james to sam
  await assertSucceeds(getDoc(doc(as('sam', 'technician'), 'jobs/j1/internal/n1')));
  await assertFails(getDoc(doc(as('james', 'technician'), 'jobs/j1/internal/n1')));
  await assertFails(getDoc(doc(as('sarah', 'customer'), 'jobs/j1/internal/n1')));
});
test('blaze: nobody edits their own role; a deactivated user is blocked', async () => {
  await assertFails(updateDoc(doc(as('sarah', 'customer'), 'users/sarah'), { role: 'admin' }));
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'users/sarah'), { active: false }));
  await assertSucceeds(getDoc(doc(as('ben', 'customer'), 'users/ben')));
  await assertFails(getDoc(doc(as('ben', 'customer'), 'jobs/jb')));
});
test('messages log is written by functions only', async () => {
  await assertFails(setDoc(doc(as('mere', 'staff'), 'messages/m1'), { customerId: 'sarah', text: 'hi' }));
});
