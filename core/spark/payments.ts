/**
 * Spark: Stripe in TEST mode with Payment Links — no server, no secret key.
 *  - Stripe.js can no longer create a Checkout session from the browser (redirectToCheckout was removed), so we
 *    send the customer to a Payment Link with client_reference_id = job/order number.
 *  - The link does not know our amount. Use a "customer chooses what to pay" link and show the amount on screen.
 *  - Nothing tells Firestore the payment succeeded (no webhook). Staff check the Stripe dashboard and call markPaid().
 */
import { doc, getDoc, runTransaction, collection, increment, updateDoc } from 'firebase/firestore';
import { TEMPLATES } from '../../shared/constants';
import type { Job, Order } from '../../shared/types';
import { jobAmount, priceCart, stripeRef } from '../common';
import { ConfigError } from '../errors';
import { getAuthInstance, getConfig, getDb, getPlatform } from '../runtime';
import { money, nowNZ } from '../time';
import type { CreatePaymentInput, PaymentStart } from '../types';
import { notifyUser } from './notify';

function linkBase(configured: string, kind: 'repair' | 'shop', amount: number): string {
  const { useEmulator, allowLiveStripe } = getConfig();
  if (configured) {
    // Safety: only Stripe TEST-mode links (…/test_…) are accepted unless live payments are explicitly allowed.
    if (!/\/test_/.test(configured) && !allowLiveStripe)
      throw new Error('Payments are paused: the Stripe link is not a test-mode link and live payments are not enabled.');
    return configured;
  }
  // Emulator-only stand-in for a Payment Link (the web app serves /pay/demo). Never used in production.
  const demo = getPlatform().demoPayUrl;
  if (useEmulator && demo) return demo(kind, amount);
  throw new ConfigError('Stripe', [kind === 'repair' ? 'STRIPE_LINK_REPAIR' : 'STRIPE_LINK_SHOP']);
}

/** Append the reference + prefilled email without the URL class (React Native's URL lacks searchParams.set). */
function linkTo(base: string, reference: string): string {
  const params: string[] = [`client_reference_id=${encodeURIComponent(stripeRef(reference))}`];
  const email = getAuthInstance().currentUser?.email;
  if (email) params.push(`prefilled_email=${encodeURIComponent(email)}`);
  const sep = base.includes('?') ? '&' : '?';
  return base + sep + params.join('&');
}

export async function createPayment(input: CreatePaymentInput): Promise<PaymentStart> {
  const db = getDb();
  const user = getAuthInstance().currentUser;
  if (!user) throw new Error('Sign in to pay.');
  const { stripeLinks } = getConfig();

  if (input.kind !== 'order') {
    const snap = await getDoc(doc(db, 'jobs', input.jobId));
    const job = snap.data() as Job | undefined;
    if (!job || job.customerId !== user.uid) throw new Error('Job not found.');
    const deposit = input.kind === 'deposit';
    if (!deposit && job.status !== 'completed') throw new Error('You can pay once the repair is complete.');
    const reference = deposit ? `${job.jobNo}-DEPOSIT` : job.jobNo;
    const amount = jobAmount(job, deposit);
    return { type: 'redirect', url: linkTo(linkBase(stripeLinks.repair, 'repair', amount), reference), amount, reference, confirmedBy: 'staff' };
  }

  const customer = (await getDoc(doc(db, 'customers', user.uid))).data();
  if (!customer) throw new Error('Finish creating your account first.');
  const priced = await priceCart(input.items, input.deliveryOption, input.installation);

  // Order number + order in one transaction (the rules check the number matches the counter bump).
  const orderRef = doc(collection(db, 'orders'));
  const orderNo = await runTransaction(db, async (tx) => {
    const counter = doc(db, 'counters/orders');
    const cur = ((await tx.get(counter)).data()?.next as number | undefined) ?? 2322;
    const order: Order = {
      orderNo: `SO-${cur}`, customerId: user.uid, customerName: customer.name as string,
      items: priced.lines, subtotal: priced.subtotal, delivery: priced.delivery, installation: priced.installation, total: priced.total,
      address: input.deliveryOption === 'collect' ? 'Click & collect — 18 Station Rd, Penrose' : input.address,
      deliveryOption: input.deliveryOption,
      payment: { status: 'pending', method: 'card', provider: 'stripe', mode: 'test' },
      fulfilment: 'new', createdAt: nowNZ(),
    };
    tx.update(counter, { next: cur + 1 });
    tx.set(orderRef, order);
    return order.orderNo;
  });
  await notifyUser({ customerId: user.uid, template: 'order_placed', orderNo, text: `Order ${orderNo} received — total ${money(priced.total)}. Complete payment to confirm it.` });
  return { type: 'redirect', url: linkTo(linkBase(stripeLinks.shop, 'shop', priced.total), orderNo), amount: priced.total, reference: orderNo, orderId: orderRef.id, confirmedBy: 'staff' };
}

/** Staff only: ask for a deposit before ordering parts. The customer sees a “Pay deposit” button on their job. */
export async function requestDeposit(jobId: string, amount: number): Promise<void> {
  const ref = doc(getDb(), 'jobs', jobId);
  const job = (await getDoc(ref)).data() as Job | undefined;
  if (!job) throw new Error('Job not found.');
  if (job.payment.depositPaidAt) throw new Error('A deposit has already been received for this job.');
  if (!(amount > 0)) throw new Error('Enter a deposit amount above $0.');
  await updateDoc(ref, { payment: { ...job.payment, status: 'deposit_requested', deposit: amount }, updatedAt: nowNZ() });
  await notifyUser({ customerId: job.customerId, jobNo: job.jobNo, template: 'deposit_request',
    text: `Deposit request: ${money(amount)} to order parts for ${job.jobNo}. Pay securely from your job page.` });
}

/** Cents-rounded amount received; the rules accept 0–100,000. */
function receivedAmount(amount: number | undefined, due: number): number {
  const v = amount ?? due;
  if (!Number.isFinite(v) || v <= 0 || v > 100000) throw new Error('Enter the amount received, as shown in the Stripe dashboard.');
  return Math.round(v * 100) / 100;
}
const balanceNote = (due: number, paid: number) =>
  paid + 0.005 < due ? ` Balance still due: ${money(due - paid)}.` : '';

/**
 * Staff only (rules enforce it): record a payment seen in the Stripe test dashboard. Idempotent.
 * `amount` is what Stripe actually received (the customer may have typed a different amount on the Payment Link).
 */
export async function markPaid(target: { kind: 'job' | 'deposit' | 'order'; id: string; amount?: number }): Promise<void> {
  const db = getDb();
  const at = nowNZ();
  if (target.kind === 'job' || target.kind === 'deposit') {
    const deposit = target.kind === 'deposit';
    const ref = doc(db, 'jobs', target.id);
    const job = await runTransaction(db, async (tx) => {
      const j = (await tx.get(ref)).data() as Job | undefined;
      if (!j) throw new Error('Job not found.');
      if (j.payment.status === 'paid' || (deposit && j.payment.depositPaidAt)) return null;   // idempotent
      const due = jobAmount(j, deposit);
      const received = receivedAmount(target.amount, due);
      const payment = deposit
        ? { ...j.payment, status: 'unpaid' as const, deposit: due, depositPaidAt: at, depositReceived: received }
        : { ...j.payment, status: 'paid' as const, paidAt: at, method: 'stripe-payment-link', amountPaid: received };
      tx.update(ref, { payment, updatedAt: at });
      return { j, due, received };
    });
    if (job) await notifyUser({
      customerId: job.j.customerId, jobNo: job.j.jobNo, template: 'payment_received',
      text: `${deposit ? 'Deposit' : 'Payment'} of ${money(job.received)} received for ${job.j.jobNo}. Thank you!${deposit ? '' : balanceNote(job.due, job.received)}`,
    });
    return;
  }
  // Order: mark paid and take the stock, like the Stripe webhook does.
  const ref = doc(db, 'orders', target.id);
  const order = await runTransaction(db, async (tx) => {
    const o = (await tx.get(ref)).data() as Order | undefined;
    if (!o) throw new Error('Order not found.');
    if (o.payment.status === 'paid') return null;
    const received = receivedAmount(target.amount, o.total);
    for (const item of o.items) tx.update(doc(db, 'products', item.productId), { stock: increment(-item.qty) });
    tx.update(ref, { payment: { ...o.payment, status: 'paid', paidAt: at, amountPaid: received }, updatedAt: at });
    return { o, received };
  });
  if (order) await notifyUser({ customerId: order.o.customerId, orderNo: order.o.orderNo, template: 'order_confirmed',
    text: TEMPLATES.order_confirmed(order.o.orderNo, money(order.received)) + balanceNote(order.o.total, order.received) });
}
