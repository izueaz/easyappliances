/**
 * Spark: Stripe in TEST mode with Payment Links — no server, no secret key.
 *  - Stripe.js can no longer create a Checkout session from the browser (redirectToCheckout was removed), so we
 *    send the customer to a Payment Link with client_reference_id = job/order number.
 *  - The link does not know our amount. Use a "customer chooses what to pay" link and show the amount on screen.
 *  - Nothing tells Firestore the payment succeeded (no webhook). Staff check the Stripe dashboard and call markPaid().
 */
import { doc, getDoc, runTransaction, collection, increment, updateDoc } from 'firebase/firestore';
import { TEMPLATES } from '@shared/constants';
import type { Job, Order } from '@shared/types';
import { auth, db } from '../../lib/firebase';
import { ConfigError, stripeLinks, USE_EMULATOR } from '../../lib/env';
import { money, nowNZ } from '../../lib/time';
import { jobAmount, priceCart, stripeRef } from '../common';
import type { CreatePaymentInput, PaymentStart } from '../types';
import { notifyUser } from './notify';

/** Emulator-only stand-in for a Payment Link: the app's own /pay/demo page. Never used in production. */
function linkBase(configured: string, kind: 'repair' | 'shop', amount: number): string {
  if (configured) {
    // Safety: only Stripe TEST-mode links (…/test_…) are accepted unless live payments are explicitly allowed.
    if (!/\/test_/.test(configured) && import.meta.env.VITE_STRIPE_ALLOW_LIVE !== 'true')
      throw new Error('Payments are paused: the Stripe link is not a test-mode link and live payments are not enabled.');
    return configured;
  }
  if (USE_EMULATOR) return `${window.location.origin}/pay/demo?kind=${kind}&amount=${amount}`;
  throw new ConfigError('Stripe', [kind === 'repair' ? 'VITE_STRIPE_LINK_REPAIR' : 'VITE_STRIPE_LINK_SHOP']);
}

function linkTo(base: string, reference: string): string {
  const url = new URL(base);
  url.searchParams.set('client_reference_id', stripeRef(reference));
  const email = auth.currentUser?.email;
  if (email) url.searchParams.set('prefilled_email', email);
  return url.toString();
}

export async function createPayment(input: CreatePaymentInput): Promise<PaymentStart> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in to pay.');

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
  const ref = doc(db, 'jobs', jobId);
  const job = (await getDoc(ref)).data() as Job | undefined;
  if (!job) throw new Error('Job not found.');
  if (job.payment.depositPaidAt) throw new Error('A deposit has already been received for this job.');
  if (!(amount > 0)) throw new Error('Enter a deposit amount above $0.');
  await updateDoc(ref, { payment: { ...job.payment, status: 'deposit_requested', deposit: amount }, updatedAt: nowNZ() });
  await notifyUser({ customerId: job.customerId, jobNo: job.jobNo, template: 'deposit_request',
    text: `Deposit request: ${money(amount)} to order parts for ${job.jobNo}. Pay securely from your job page.` });
}

/** Staff only (rules enforce it): record a payment seen in the Stripe test dashboard. Idempotent. */
export async function markPaid(target: { kind: 'job' | 'deposit' | 'order'; id: string }): Promise<void> {
  const at = nowNZ();
  if (target.kind === 'job' || target.kind === 'deposit') {
    const deposit = target.kind === 'deposit';
    const ref = doc(db, 'jobs', target.id);
    const job = await runTransaction(db, async (tx) => {
      const j = (await tx.get(ref)).data() as Job | undefined;
      if (!j) throw new Error('Job not found.');
      if (j.payment.status === 'paid' || (deposit && j.payment.depositPaidAt)) return null;   // idempotent
      const payment = deposit
        ? { ...j.payment, status: 'unpaid' as const, deposit: jobAmount(j, true), depositPaidAt: at }
        : { ...j.payment, status: 'paid' as const, paidAt: at, method: 'stripe-payment-link' };
      tx.update(ref, { payment, updatedAt: at });
      return j;
    });
    if (job) await notifyUser({
      customerId: job.customerId, jobNo: job.jobNo, template: 'payment_received',
      text: `${deposit ? 'Deposit' : 'Payment'} of ${money(jobAmount(job, deposit))} received for ${job.jobNo}. Thank you!`,
    });
    return;
  }
  // Order: mark paid and take the stock, like the Stripe webhook does.
  const ref = doc(db, 'orders', target.id);
  const order = await runTransaction(db, async (tx) => {
    const o = (await tx.get(ref)).data() as Order | undefined;
    if (!o) throw new Error('Order not found.');
    if (o.payment.status === 'paid') return null;
    for (const item of o.items) tx.update(doc(db, 'products', item.productId), { stock: increment(-item.qty) });
    tx.update(ref, { payment: { ...o.payment, status: 'paid', paidAt: at }, updatedAt: at });
    return o;
  });
  if (order) await notifyUser({ customerId: order.customerId, orderNo: order.orderNo, template: 'order_confirmed', text: TEMPLATES.order_confirmed(order.orderNo, money(order.total)) });
}
