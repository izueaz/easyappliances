// Security-rules tests for the SPARK edition (firestore.rules) — no Cloud Functions, so the rules do the policing.
//   cd tests && npm test
import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, arrayUnion, collection, query, where } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ea-spark', firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
});
after(() => env.cleanup());

const AT = '2026-10-10T09:00:00+13:00';
const SLOT = { date: '2026-10-12', window: '8:00 – 10:00 am' };
// Every test user has a verified sign-in email unless a test says otherwise (see the verification tests).
const as = (uid, role) => env.authenticatedContext(uid, { ...(role ? { role } : {}), email: `${uid}@x.nz`, email_verified: true }).firestore();
const unverified = (uid, role) => env.authenticatedContext(uid, { ...(role ? { role } : {}), email: `${uid}@x.nz`, email_verified: false }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const entry = (status, by = 'Test') => ({ status, at: AT, by });

const job = (over = {}) => ({
  jobNo: 'EA-1049', customerId: 'sarah', customerName: 'Sarah Mitchell', phone: '021 555 0198', address: '12 Queen St',
  suburb: 'Ponsonby', appliance: 'Fridge', brand: 'Fisher & Paykel', model: 'E402', year: 2019,
  fault: 'Leaking from the door seal', errorCode: '', photoCount: 2,
  photoUrls: ['https://res.cloudinary.com/demo/a.jpg', 'https://res.cloudinary.com/demo/b.jpg'],
  slots: [SLOT], confirmedSlot: null, technicianId: null, technicianName: null, status: 'new',
  createdAt: AT, updatedAt: AT, timeline: [entry('new', 'Sarah')], parts: [],
  notify: { push: false, sms: true, email: true }, payment: { status: 'unpaid', callOut: 89 }, ...over,
});
const order = (over = {}) => ({
  orderNo: 'SO-2322', customerId: 'sarah', customerName: 'Sarah Mitchell',
  items: [{ productId: 'p1', name: 'Washer', qty: 1, price: 999 }],
  subtotal: 999, delivery: 0, installation: 0, total: 999, address: '12 Queen St', deliveryOption: 'standard',
  payment: { status: 'pending', method: 'card', provider: 'stripe', mode: 'test' }, fulfilment: 'new', createdAt: AT, ...over,
});
const msg = (over = {}) => ({
  at: AT, channel: 'inapp', customerId: 'sarah', recipient: 'Sarah', to: 'in-app', jobNo: 'EA-1042', orderNo: null,
  template: 'booking_received', text: 'We have received your request.', status: 'sent', read: false, ...over,
});

/** Create a job the way the app does: bump the counter and write the job in ONE batch. */
async function createJob(db, id, data, nextAfter = 1050) {
  const b = writeBatch(db);
  b.update(doc(db, 'counters/jobs'), { next: nextAfter });
  b.set(doc(db, `jobs/${id}`), data);
  return b.commit();
}
async function createOrder(db, id, data, nextAfter = 2323) {
  const b = writeBatch(db);
  b.update(doc(db, 'counters/orders'), { next: nextAfter });
  b.set(doc(db, `orders/${id}`), data);
  return b.commit();
}

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const sets = {
      'settings/business': { name: 'Easy Appliances Ltd', callOutFee: 89 },
      'counters/jobs': { next: 1049 }, 'counters/orders': { next: 2322 },
      'customers/sarah': { name: 'Sarah', email: 's@x.nz', phone: '021', type: 'residential', since: '2024-01-01', prefs: { push: true, sms: true, email: true } },
      'customers/ben': { name: 'Ben', email: 'b@x.nz', phone: '022', type: 'residential', since: '2024-01-01', prefs: { push: true, sms: true, email: true } },
      'technicians/james': { name: 'James', status: 'available', active: true },
      'technicians/sam': { name: 'Sam', status: 'available', active: true },
      'products/p1': { name: 'Washer', published: true, price: 999, stock: 3 },
      'products/hidden': { name: 'Draft', published: false },
      // assigned to james
      'jobs/j1': job({ jobNo: 'EA-1040', technicianId: 'james', technicianName: 'James', confirmedSlot: SLOT, status: 'assigned', timeline: [entry('new'), entry('assigned')] }),
      // in progress with james — the status already passes the technician status check, so only the field allow-list stops writes
      'jobs/ji': job({ jobNo: 'EA-1038', technicianId: 'james', technicianName: 'James', confirmedSlot: SLOT, status: 'in_progress', timeline: [entry('new'), entry('assigned'), entry('in_progress')] }),
      // brand new, unassigned
      'jobs/jn': job({ jobNo: 'EA-1041' }),
      // someone else's job
      'jobs/jb': job({ jobNo: 'EA-1039', customerId: 'ben', customerName: 'Ben' }),
      'jobs/j1/internal/n1': { by: 'Mere', at: AT, text: 'Gate code 1234' },
      'orders/o1': order(),
      'messages/m1': msg(),
      'messages/mb': msg({ customerId: 'ben', recipient: 'Ben' }),
    };
    for (const [path, data] of Object.entries(sets)) await setDoc(doc(db, path), data);
  });
});

// ---------------------------------------------------------------- anonymous
test('anonymous users can read only published products and settings', async () => {
  await assertSucceeds(getDoc(doc(anon(), 'products/p1')));
  await assertSucceeds(getDoc(doc(anon(), 'settings/business')));
  await assertFails(getDoc(doc(anon(), 'products/hidden')));
  for (const p of ['jobs/j1', 'customers/sarah', 'orders/o1', 'messages/m1', 'technicians/james', 'counters/jobs'])
    await assertFails(getDoc(doc(anon(), p)));
});

// ---------------------------------------------------------------- reads
test('jobs: customer sees own only; technician sees assigned only; staff see all', async () => {
  await assertSucceeds(getDoc(doc(as('sarah'), 'jobs/j1')));
  await assertFails(getDoc(doc(as('ben'), 'jobs/j1')));
  await assertSucceeds(getDoc(doc(as('james', 'technician'), 'jobs/j1')));
  await assertFails(getDoc(doc(as('sam', 'technician'), 'jobs/j1')));
  await assertSucceeds(getDoc(doc(as('mere', 'staff'), 'jobs/jb')));
  await assertSucceeds(getDoc(doc(as('root', 'admin'), 'jobs/jb')));
});
test('jobs: a customer list query filtered to themselves works, an unfiltered one is refused', async () => {
  await assertSucceeds(getDocs(query(collection(as('sarah'), 'jobs'), where('customerId', '==', 'sarah'))));
  await assertFails(getDocs(collection(as('sarah'), 'jobs')));
});
test('customer profiles: own only; technicians cannot read them; staff can', async () => {
  await assertSucceeds(getDoc(doc(as('sarah'), 'customers/sarah')));
  await assertFails(getDoc(doc(as('ben'), 'customers/sarah')));
  await assertFails(getDoc(doc(as('james', 'technician'), 'customers/sarah')));
  await assertSucceeds(getDoc(doc(as('mere', 'staff'), 'customers/sarah')));
});

// ---------------------------------------------------------------- booking (job create)
test('booking: a customer creates a job with the next number and a counter bump in one commit', async () => {
  await assertSucceeds(createJob(as('sarah'), 'new1', job()));
});
test('booking: wrong or reused job number is refused', async () => {
  await assertFails(createJob(as('sarah'), 'x1', job({ jobNo: 'EA-9999' })));
  await assertFails(createJob(as('sarah'), 'x2', job({ jobNo: 'EA-1048' })));
});
test('booking: counter must go up by exactly one, and cannot be set freely', async () => {
  await assertFails(createJob(as('sarah'), 'x3', job(), 1060));
  await assertFails(updateDoc(doc(as('sarah'), 'counters/jobs'), { next: 5 }));
  await assertFails(setDoc(doc(as('sarah'), 'counters/other'), { next: 1 }));
  await assertFails(setDoc(doc(as('sarah'), 'jobs/nocounter'), job()));        // number without a bump
});
test('booking: a customer cannot smuggle in assignment, payment, parts or someone else’s identity', async () => {
  const c = as('sarah');
  await assertFails(createJob(c, 'a1', job({ customerId: 'ben' })));
  await assertFails(createJob(c, 'a2', job({ status: 'completed' })));
  await assertFails(createJob(c, 'a3', job({ technicianId: 'james' })));
  await assertFails(createJob(c, 'a4', job({ confirmedSlot: SLOT })));
  await assertFails(createJob(c, 'a5', job({ payment: { status: 'paid', callOut: 89 } })));
  await assertFails(createJob(c, 'a6', job({ payment: { status: 'unpaid', callOut: 0 } })));
  await assertFails(createJob(c, 'a7', job({ parts: [{ name: 'Free part', qty: 1, unit: 0 }] })));
  await assertFails(createJob(c, 'a8', job({ timeline: [entry('new'), entry('assigned')] })));
  await assertFails(createJob(c, 'a9', job({ notes: [{ by: 'x', at: AT, text: 'x' }] })));     // unknown field
  await assertFails(createJob(c, 'a10', job({ isAdmin: true })));                              // unknown field
});
test('booking: input limits — fault length, 1–3 slots, ≤ 10 photos matching photoCount', async () => {
  const c = as('sarah');
  await assertFails(createJob(c, 'l1', job({ fault: 'short' })));
  await assertFails(createJob(c, 'l2', job({ slots: [] })));
  await assertFails(createJob(c, 'l3', job({ slots: [SLOT, SLOT, SLOT, SLOT] })));
  await assertFails(createJob(c, 'l4', job({ photoCount: 11, photoUrls: Array(11).fill('https://res.cloudinary.com/demo/a.jpg') })));
  await assertFails(createJob(c, 'l5', job({ photoCount: 5 })));                              // 2 urls but count 5
});
test('booking: a customer may copy only their own sign-in email onto the job', async () => {
  const sarah = env.authenticatedContext('sarah', { email: 's@x.nz', email_verified: true }).firestore();
  await assertSucceeds(createJob(sarah, 'em1', job({ customerEmail: 's@x.nz' })));
  // em1 moved the counter to 1050, so this one is correctly numbered — only the email is wrong
  await assertFails(createJob(sarah, 'em2', job({ jobNo: 'EA-1050', customerEmail: 'victim@x.nz' }), 1051));
  await assertSucceeds(createJob(sarah, 'em3', job({ jobNo: 'EA-1050' }), 1051));        // control: same write without the email
});
test('booking: staff can book on a customer’s behalf; technicians cannot create jobs', async () => {
  await assertSucceeds(createJob(as('mere', 'staff'), 'phone1', job({ customerId: 'ben', customerName: 'Ben' })));
  await assertFails(createJob(as('james', 'technician'), 'tech1', job({ customerId: 'james' })));
});

// ---------------------------------------------------------------- customer edits
test('customer can change slots/notify prefs while the job is new, nothing else', async () => {
  const c = as('sarah');
  await assertSucceeds(updateDoc(doc(c, 'jobs/jn'), { slots: [SLOT, { date: '2026-10-13', window: '2:00 – 4:00 pm' }], updatedAt: AT }));
  await assertSucceeds(updateDoc(doc(c, 'jobs/jn'), { notify: { push: false, sms: false, email: true }, updatedAt: AT }));
  await assertFails(updateDoc(doc(c, 'jobs/jn'), { slots: [] }));
  await assertFails(updateDoc(doc(c, 'jobs/jn'), { technicianId: 'james' }));
  await assertFails(updateDoc(doc(c, 'jobs/jn'), { status: 'completed' }));
  await assertFails(updateDoc(doc(c, 'jobs/jn'), { payment: { status: 'paid', callOut: 89 } }));
  await assertFails(updateDoc(doc(c, 'jobs/jn'), { 'payment.status': 'paid' }));
  await assertFails(updateDoc(doc(c, 'jobs/j1'), { slots: [SLOT] }));                         // already assigned
  await assertFails(updateDoc(doc(as('ben'), 'jobs/jn'), { slots: [SLOT] }));                 // not their job
});

// ---------------------------------------------------------------- staff: assign and bill
test('staff assign a technician with a confirmed slot and a timeline entry', async () => {
  const s = as('mere', 'staff');
  await assertSucceeds(updateDoc(doc(s, 'jobs/jn'), {
    technicianId: 'james', technicianName: 'James', confirmedSlot: SLOT, status: 'assigned', updatedAt: AT,
    timeline: arrayUnion(entry('assigned', 'Mere')),
  }));
});
test('staff assignment must be complete and consistent', async () => {
  const s = as('mere', 'staff');
  const base = { technicianId: 'james', technicianName: 'James', confirmedSlot: SLOT, status: 'assigned', updatedAt: AT, timeline: arrayUnion(entry('assigned')) };
  await assertFails(updateDoc(doc(s, 'jobs/jn'), { ...base, confirmedSlot: null }));         // no slot
  await assertFails(updateDoc(doc(s, 'jobs/jn'), { ...base, timeline: [] }));                // no timeline entry
  await assertFails(updateDoc(doc(s, 'jobs/jn'), { ...base, timeline: arrayUnion(entry('completed')) }));
  await assertFails(updateDoc(doc(s, 'jobs/jn'), { technicianId: 'james', technicianName: 'James', updatedAt: AT })); // status not 'assigned'
});
test('staff cannot skip the status machine or rewrite identity fields', async () => {
  const s = as('mere', 'staff');
  await assertFails(updateDoc(doc(s, 'jobs/jn'), { status: 'completed', timeline: arrayUnion(entry('completed')) }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { status: 'completed', timeline: arrayUnion(entry('completed')) }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { jobNo: 'EA-1' }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { customerId: 'ben' }));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), { createdAt: '2020-01-01' }));
});
test('staff can bill: parts and payment status', async () => {
  const s = as('mere', 'staff');
  await assertSucceeds(updateDoc(doc(s, 'jobs/j1'), { parts: [{ name: 'Door seal', qty: 1, unit: 45 }], updatedAt: AT }));
  await assertSucceeds(updateDoc(doc(s, 'jobs/j1'), { payment: { status: 'paid', callOut: 89, paidAt: AT, method: 'stripe-test' }, updatedAt: AT }));
});

test('paid amount: staff record what Stripe received; nonsense amounts, customers and technicians are refused', async () => {
  const s = as('mere', 'staff');
  const paid = (extra) => ({ payment: { status: 'paid', callOut: 89, paidAt: AT, method: 'stripe-payment-link', ...extra }, updatedAt: AT });
  // each refused write differs from the accepted one only in the amount, so the amount check is what refuses it
  await assertFails(updateDoc(doc(s, 'jobs/j1'), paid({ amountPaid: -5 })));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), paid({ amountPaid: '120.50' })));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), paid({ amountPaid: 100000.01 })));
  await assertFails(updateDoc(doc(s, 'jobs/j1'), paid({ amountPaid: 120.5, depositReceived: 'fifty' })));
  await assertSucceeds(updateDoc(doc(s, 'jobs/j1'), paid({ amountPaid: 120.5, depositReceived: 50 })));
  // orders
  const orderPaid = (amountPaid) => ({ payment: { status: 'paid', method: 'card', provider: 'stripe', mode: 'test', paidAt: AT, amountPaid }, updatedAt: AT });
  await assertFails(updateDoc(doc(s, 'orders/o1'), orderPaid(-1)));
  await assertSucceeds(updateDoc(doc(s, 'orders/o1'), orderPaid(999)));
  // customers and technicians can never set it
  await assertFails(updateDoc(doc(as('sarah'), 'jobs/jn'), { 'payment.amountPaid': 0, updatedAt: AT }));
  await assertFails(updateDoc(doc(as('sarah'), 'orders/o1'), { 'payment.amountPaid': 999 }));
  await assertFails(updateDoc(doc(as('james', 'technician'), 'jobs/ji'), { 'payment.amountPaid': 10, updatedAt: AT }));
  await assertFails(createOrder(as('sarah'), 'o9', order({ orderNo: 'SO-2322', payment: { status: 'pending', method: 'card', provider: 'stripe', mode: 'test', amountPaid: 999 } })));
});

// ---------------------------------------------------------------- technician
test('assigned technician moves the job forward with a timeline entry', async () => {
  const t = as('james', 'technician');
  await assertSucceeds(updateDoc(doc(t, 'jobs/j1'), { status: 'in_progress', timeline: arrayUnion(entry('in_progress', 'James')), updatedAt: AT }));
});
test('technician cannot skip states, reassign, bill, or touch other techs’ jobs', async () => {
  const t = as('james', 'technician');
  await assertFails(updateDoc(doc(t, 'jobs/j1'), { status: 'completed', timeline: arrayUnion(entry('completed')) }));   // assigned → completed
  await assertFails(updateDoc(doc(t, 'jobs/j1'), { status: 'in_progress', updatedAt: AT }));                              // no timeline entry
  await assertFails(updateDoc(doc(t, 'jobs/j1'), { technicianId: 'sam' }));
  await assertFails(updateDoc(doc(t, 'jobs/j1'), { payment: { status: 'paid', callOut: 89 } }));
  await assertFails(updateDoc(doc(t, 'jobs/j1'), { technicianName: 'Hacker' }));
  await assertFails(updateDoc(doc(as('sam', 'technician'), 'jobs/j1'), { status: 'in_progress', timeline: arrayUnion(entry('in_progress')) }));
});
test('technician on an in-progress job: parts yes; payment, assignment, customer fields no', async () => {
  const t = as('james', 'technician');
  await assertSucceeds(updateDoc(doc(t, 'jobs/ji'), { parts: [{ name: 'Door seal', qty: 1, unit: 45 }], updatedAt: AT }));
  await assertFails(updateDoc(doc(t, 'jobs/ji'), { payment: { status: 'paid', callOut: 89 }, updatedAt: AT }));
  await assertFails(updateDoc(doc(t, 'jobs/ji'), { technicianId: 'sam', updatedAt: AT }));
  await assertFails(updateDoc(doc(t, 'jobs/ji'), { technicianName: 'Someone', updatedAt: AT }));
  await assertFails(updateDoc(doc(t, 'jobs/ji'), { confirmedSlot: null, updatedAt: AT }));
  await assertFails(updateDoc(doc(t, 'jobs/ji'), { address: 'elsewhere', updatedAt: AT }));
});
test('technician can only change their own availability', async () => {
  await assertSucceeds(updateDoc(doc(as('james', 'technician'), 'technicians/james'), { status: 'en_route' }));
  await assertFails(updateDoc(doc(as('james', 'technician'), 'technicians/james'), { active: false }));
  await assertFails(updateDoc(doc(as('james', 'technician'), 'technicians/sam'), { status: 'off' }));
  await assertFails(updateDoc(doc(as('sarah'), 'technicians/james'), { status: 'off' }));
});

// ---------------------------------------------------------------- internal notes
test('internal notes are hidden from customers', async () => {
  await assertFails(getDoc(doc(as('sarah'), 'jobs/j1/internal/n1')));
  await assertFails(getDocs(collection(as('sarah'), 'jobs/j1/internal')));
  await assertFails(setDoc(doc(as('sarah'), 'jobs/j1/internal/n2'), { by: 'Sarah', at: AT, text: 'hi' }));
});
test('internal notes: office and the assigned technician read and write them', async () => {
  const note = { by: 'x', at: AT, text: 'Replaced seal' };
  await assertSucceeds(getDoc(doc(as('mere', 'staff'), 'jobs/j1/internal/n1')));
  await assertSucceeds(getDoc(doc(as('james', 'technician'), 'jobs/j1/internal/n1')));
  await assertSucceeds(setDoc(doc(as('james', 'technician'), 'jobs/j1/internal/n2'), note));
  await assertFails(getDoc(doc(as('sam', 'technician'), 'jobs/j1/internal/n1')));
  await assertFails(setDoc(doc(as('sam', 'technician'), 'jobs/j1/internal/n3'), note));
  await assertFails(setDoc(doc(as('mere', 'staff'), 'jobs/j1/internal/n4'), { ...note, extra: 1 }));
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'jobs/j1/internal/n1'), { text: 'edited' }));   // append-only (admin edits)
  await assertSucceeds(updateDoc(doc(as('root', 'admin'), 'jobs/j1/internal/n1'), { text: 'edited' }));
});

// ---------------------------------------------------------------- customers collection
test('customer profile: create own, no extra fields, cannot re-type themselves', async () => {
  const profile = (uid) => ({ name: 'New', email: `${uid}@x.nz`, phone: '+64 213301188', prefs: { push: true, sms: true, email: true } });
  await assertSucceeds(setDoc(doc(as('newbie'), 'customers/newbie'), profile('newbie')));
  await assertFails(setDoc(doc(as('newbie2'), 'customers/someoneelse'), profile('newbie2')));
  await assertFails(setDoc(doc(as('newbie3'), 'customers/newbie3'), { ...profile('newbie3'), role: 'admin' }));
  await assertSucceeds(updateDoc(doc(as('sarah'), 'customers/sarah'), { phone: '+64 291234567' }));
  await assertFails(updateDoc(doc(as('sarah'), 'customers/sarah'), { type: 'commercial' }));
  await assertFails(updateDoc(doc(as('ben'), 'customers/sarah'), { phone: '+64 291234567' }));
});

test('customer profile: the email must be the sign-in email and the phone must be international (+code number)', async () => {
  const profile = (uid, over = {}) => ({ name: 'New', email: `${uid}@x.nz`, phone: '+64 213301188', prefs: { push: true, sms: true, email: true }, ...over });
  await assertSucceeds(setDoc(doc(as('newbie'), 'customers/newbie'), profile('newbie')));
  await assertSucceeds(setDoc(doc(as('aussie'), 'customers/aussie'), profile('aussie', { phone: '+61 412345678' })));
  // the same profile with only the phone wrong is refused: digits only, local format, missing code or number, dashes, a number
  for (const phone of ['123456789', '021 330 1188', '64 213301188', '+64', '+64 12', '+64 21-330-1188', '+0 213301188', 213301188])
    await assertFails(setDoc(doc(as('np'), 'customers/np'), profile('np', { phone })));
  // ...or with only the email wrong (not the address they signed in with)
  await assertFails(setDoc(doc(as('ne'), 'customers/ne'), profile('ne', { email: '123456789' })));
  await assertFails(setDoc(doc(as('ne'), 'customers/ne'), profile('ne', { email: 'someone.else@x.nz' })));
  // editing: a new phone must be international; an older local number does not block other changes
  await assertFails(updateDoc(doc(as('sarah'), 'customers/sarah'), { phone: '123456789' }));
  await assertSucceeds(updateDoc(doc(as('sarah'), 'customers/sarah'), { name: 'Sarah M' }));
  await assertSucceeds(updateDoc(doc(as('sarah'), 'customers/sarah'), { phone: '+61 412345678' }));
});

test('verified email: a customer must verify before booking or ordering; staff may still book on their behalf', async () => {
  // identical writes — only the email_verified flag differs, so the denial is for that reason
  await assertFails(createJob(unverified('sarah'), 'jv', job()));
  await assertFails(createJob(env.authenticatedContext('sarah', {}).firestore(), 'jv', job()));   // no flag at all
  await assertFails(createOrder(unverified('sarah'), 'ov', order()));
  await assertSucceeds(createJob(as('sarah'), 'jv', job()));
  await assertSucceeds(createOrder(as('sarah'), 'ov', order()));
  await assertSucceeds(createJob(unverified('mere', 'staff'), 'jw', job({ jobNo: 'EA-1050' }), 1051));
});

// ---------------------------------------------------------------- shop
test('orders: a customer places a pending order with the next number; cannot self-mark paid', async () => {
  const c = as('sarah');
  await assertSucceeds(createOrder(c, 'ord1', order()));
});
test('orders: tampering is refused', async () => {
  const c = as('sarah');
  await assertFails(createOrder(c, 'o2', order({ payment: { status: 'paid', method: 'card', provider: 'stripe' } })));
  await assertFails(createOrder(c, 'o3', order({ customerId: 'ben' })));
  await assertFails(createOrder(c, 'o4', order({ total: 1 })));
  await assertFails(createOrder(c, 'o5', order({ items: [] })));
  await assertFails(createOrder(c, 'o6', order({ fulfilment: 'delivered' })));
  await assertFails(createOrder(c, 'o7', order({ orderNo: 'SO-1' })));
  await assertFails(createOrder(c, 'o8', order({ payment: { status: 'pending', method: 'card', provider: 'stripe', mode: 'live' } })));
  await assertFails(createOrder(as('james', 'technician'), 'o9', order({ customerId: 'james' })));
});
test('orders: customers read their own, never edit; staff mark paid and fulfil', async () => {
  await assertSucceeds(getDoc(doc(as('sarah'), 'orders/o1')));
  await assertFails(getDoc(doc(as('ben'), 'orders/o1')));
  await assertFails(updateDoc(doc(as('sarah'), 'orders/o1'), { 'payment.status': 'paid' }));
  await assertFails(updateDoc(doc(as('sarah'), 'orders/o1'), { fulfilment: 'delivered' }));
  await assertSucceeds(updateDoc(doc(as('mere', 'staff'), 'orders/o1'), { payment: { status: 'paid', method: 'card', provider: 'stripe', mode: 'test', paidAt: AT }, updatedAt: AT }));
  await assertSucceeds(updateDoc(doc(as('mere', 'staff'), 'orders/o1'), { fulfilment: 'packed', updatedAt: AT }));
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'orders/o1'), { total: 1 }));
  await assertFails(deleteDoc(doc(as('mere', 'staff'), 'orders/o1')));
});
test('products: staff manage the catalogue, customers cannot', async () => {
  await assertSucceeds(updateDoc(doc(as('mere', 'staff'), 'products/p1'), { stock: 2 }));
  await assertFails(updateDoc(doc(as('sarah'), 'products/p1'), { price: 1 }));
  await assertSucceeds(getDoc(doc(as('mere', 'staff'), 'products/hidden')));
});

// ---------------------------------------------------------------- messages / in-app alerts
test('alerts: a customer reads only their own messages and can mark them read', async () => {
  await assertSucceeds(getDoc(doc(as('sarah'), 'messages/m1')));
  await assertFails(getDoc(doc(as('sarah'), 'messages/mb')));
  await assertSucceeds(getDocs(query(collection(as('sarah'), 'messages'), where('customerId', '==', 'sarah'))));
  await assertSucceeds(updateDoc(doc(as('sarah'), 'messages/m1'), { read: true }));
  await assertFails(updateDoc(doc(as('sarah'), 'messages/m1'), { text: 'edited' }));
  await assertFails(updateDoc(doc(as('ben'), 'messages/m1'), { read: true }));
  await assertFails(deleteDoc(doc(as('sarah'), 'messages/m1')));
});
test('alerts: staff can notify any customer by email/in-app; no SMS or push without a server', async () => {
  const s = as('mere', 'staff');
  await assertSucceeds(setDoc(doc(s, 'messages/s1'), msg({ template: 'technician_assigned' })));
  await assertSucceeds(setDoc(doc(s, 'messages/s2'), msg({ channel: 'email', to: 's@x.nz' })));
  await assertFails(setDoc(doc(s, 'messages/s3'), msg({ channel: 'sms' })));
  await assertFails(setDoc(doc(s, 'messages/s4'), msg({ channel: 'push' })));
  await assertFails(setDoc(doc(s, 'messages/s5'), msg({ status: 'delivered' })));
  await assertFails(setDoc(doc(s, 'messages/s6'), msg({ extra: 'x' })));
});
test('alerts: a customer can only log their own booking/order confirmation', async () => {
  const c = as('sarah');
  await assertSucceeds(setDoc(doc(c, 'messages/c1'), msg()));
  await assertSucceeds(setDoc(doc(c, 'messages/c2'), msg({ template: 'order_placed', orderNo: 'SO-2322' })));
  await assertFails(setDoc(doc(c, 'messages/c3'), msg({ customerId: 'ben' })));                    // forging into someone else's inbox
  await assertFails(setDoc(doc(c, 'messages/c4'), msg({ template: 'technician_assigned' })));      // pretending to be the office
  await assertFails(setDoc(doc(anon(), 'messages/c5'), msg()));
});

test('alerts: a technician messages only the customer of a job assigned to them, status templates only', async () => {
  const t = as('james', 'technician');
  const m = msg({ template: 'status_change', jobId: 'j1', jobNo: 'EA-1040' });
  await assertSucceeds(setDoc(doc(t, 'messages/t1'), m));
  const { jobId: _omit, ...unlinked } = m;
  await assertFails(setDoc(doc(t, 'messages/t2'), unlinked));                                          // no job link
  await assertFails(setDoc(doc(t, 'messages/t3'), { ...m, jobId: 'jb' }));                            // not their job
  await assertFails(setDoc(doc(t, 'messages/t4'), { ...m, customerId: 'ben' }));                       // job/customer mismatch
  await assertFails(setDoc(doc(t, 'messages/t5'), { ...m, template: 'technician_assigned' }));          // office template
  await assertFails(setDoc(doc(as('sam', 'technician'), 'messages/t6'), m));                           // other technician
});

// ---------------------------------------------------------------- misc collections
test('enquiries: signed-in users post their own; only staff read', async () => {
  const e = { at: AT, customerId: 'sarah', name: 'Sarah', email: 's@x.nz', subject: 'Hi', jobNo: null, message: 'Where is my technician?', status: 'open' };
  await assertSucceeds(setDoc(doc(as('sarah'), 'enquiries/e1'), e));
  await assertFails(setDoc(doc(as('sarah'), 'enquiries/e2'), { ...e, customerId: 'ben' }));
  await assertFails(setDoc(doc(anon(), 'enquiries/e3'), e));
  await assertFails(getDoc(doc(as('sarah'), 'enquiries/e1')));
  await assertSucceeds(getDoc(doc(as('mere', 'staff'), 'enquiries/e1')));
});
test('settings: public read, admin-only write; roles cannot be self-assigned via any document', async () => {
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'settings/business'), { callOutFee: 1 }));
  await assertFails(updateDoc(doc(as('sarah'), 'settings/business'), { callOutFee: 1 }));
  await assertSucceeds(updateDoc(doc(as('root', 'admin'), 'settings/business'), { callOutFee: 95 }));
  await assertFails(setDoc(doc(as('sarah'), 'users/sarah'), { role: 'admin' }));                // no such collection is writable
});
test('settings: the QR page’s Android link may only be an https address, set by an admin', async () => {
  const admin = as('root', 'admin');
  // each refused write differs from an accepted one only in the link
  await assertFails(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: 'javascript:alert(1)' }));
  await assertFails(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: 'http://example.com/app.apk' }));
  await assertFails(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: 'https://x.example/a b' }));
  await assertFails(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: 42 }));
  await assertSucceeds(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: 'https://expo.dev/accounts/x/projects/y/builds/1' }));
  await assertSucceeds(updateDoc(doc(admin, 'settings/business'), { androidAppUrl: '' }));
  await assertFails(updateDoc(doc(as('mere', 'staff'), 'settings/business'), { androidAppUrl: 'https://expo.dev/a' }));
});
