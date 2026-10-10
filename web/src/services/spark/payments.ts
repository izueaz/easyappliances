/**
 * Spark: Stripe in TEST mode with Payment Links — no server, no secret key.
 *  - Stripe.js can no longer create a Checkout session from the browser (redirectToCheckout was removed), so we
 *    send the customer to a Payment Link with client_reference_id = job/order number.
 *  - The link does not know our amount. Use a "customer chooses what to pay" link and show the amount on screen.
 *  - Nothing tells Firestore the payment succeeded (no webhook). Staff check the Stripe dashboard and call markPaid().
 */
import { doc, getDoc, runTransaction, collection, increment } from 'firebase/firestore';
import { TEMPLATES } from '@shared/constants';
import type { Job, Order } from '@shared/types';
import { auth, db } from '../../lib/firebase';
import { ConfigError, stripeLinks } from '../../lib/env';
import { money, nowNZ } from '../../lib/time';
import { jobAmount, priceCart, stripeRef } from '../common';
import type { CreatePaymentInput, PaymentStart } from '../types';
import { notifyUser } from './notify';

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
    if (!stripeLinks.repair) throw new ConfigError('Stripe', ['VITE_STRIPE_LINK_REPAIR']);
    const snap = await getDoc(doc(db, 'jobs', input.jobId));
    const job = snap.data() as Job | undefined;
    if (!job || job.customerId !== user.uid) throw new Error('Job not found.');
    const deposit = input.kind === 'deposit';
    if (!deposit && job.status !== 'completed') throw new Error('You can pay once the repair is complete.');
    const reference = deposit ? `${job.jobNo}-DEPOSIT` : job.jobNo;
    return { type: 'redirect', url: linkTo(stripeLinks.repair, reference), amount: jobAmount(job, deposit), reference, confirmedBy: 'staff' };
  }

  if (!stripeLinks.shop) throw new ConfigError('Stripe', ['VITE_STRIPE_LINK_SHOP']);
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
  return { type: 'redirect', url: linkTo(stripeLinks.shop, orderNo), amount: priced.total, reference: orderNo, orderId: orderRef.id, confirmedBy: 'staff' };
}

/** Staff only (rules enforce it): record a payment seen in the Stripe test dashboard. Idempotent. */
export async function markPaid(target: { kind: 'job' | 'order'; id: string }): Promise<void> {
  const at = nowNZ();
  if (target.kind === 'job') {
    const ref = doc(db, 'jobs', target.id);
    const job = await runTransaction(db, async (tx) => {
      const j = (await tx.get(ref)).data() as Job | undefined;
      if (!j) throw new Error('Job not found.');
      if (j.payment.status === 'paid') return null;
      tx.update(ref, { payment: { ...j.payment, status: 'paid', paidAt: at, method: 'stripe-payment-link' }, updatedAt: at });
      return j;
    });
    if (job) await notifyUser({ customerId: job.customerId, jobNo: job.jobNo, template: 'payment_received', text: `Payment of ${money(jobAmount(job, false))} received for ${job.jobNo}. Thank you!` });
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
