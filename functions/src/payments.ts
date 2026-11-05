/**
 * Shop checkout + repair payments with Stripe.
 *  createCheckout (callable) — prices the cart SERVER-SIDE, creates a pending order and a PaymentIntent.
 *  payJob (callable)         — PaymentIntent for a completed repair (or a deposit).
 *  stripeWebhook (HTTP)      — on payment success: marks order/job paid, decrements stock in a transaction, notifies.
 *  onOrderUpdated            — tells the customer when fulfilment moves on.
 */
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import Stripe from 'stripe';
import { db, nowNZ, money } from './admin';
import { notify, NOTIFY_SECRETS } from './notify';
import { TEMPLATES } from './shared/constants';
import type { BusinessSettings, Customer, Job, Order, Product } from './shared/types';

const STRIPE_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');
const stripe = () => new Stripe(STRIPE_KEY.value());
const cents = (n: number) => Math.round(n * 100);

interface CheckoutInput {
  items: { productId: string; qty: number }[];
  deliveryOption: 'standard' | 'express' | 'collect';
  installation: boolean;
  address: string;
}

export const createCheckout = onCall({ secrets: [STRIPE_KEY] }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in to place an order.');
  if (req.auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Verify your email address before placing an order.');
  const input = req.data as CheckoutInput;
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 20) throw new HttpsError('invalid-argument', 'Your cart is empty.');

  const settings = (await db.doc('settings/business').get()).data() as BusinessSettings;
  const customer = (await db.doc(`customers/${req.auth.uid}`).get()).data() as Customer | undefined;
  if (!customer) throw new HttpsError('failed-precondition', 'Finish creating your account first.');

  // Price everything from Firestore — never trust prices sent by the client.
  const items = await Promise.all(input.items.map(async ({ productId, qty }) => {
    const p = (await db.doc(`products/${productId}`).get()).data() as Product | undefined;
    if (!p || !p.published) throw new HttpsError('not-found', 'A product in your cart is no longer available.');
    if (!Number.isInteger(qty) || qty < 1 || qty > p.stock) throw new HttpsError('failed-precondition', `Only ${p.stock} ${p.name} left in stock.`);
    return { productId, name: p.name, qty, price: p.price, imageKey: p.imageKey };
  }));
  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  const delivery = input.deliveryOption === 'express' ? settings.expressDelivery
    : input.deliveryOption === 'standard' && subtotal < settings.freeDeliveryOver ? 29 : 0;
  const installation = input.installation ? settings.installationFee : 0;
  const total = subtotal + delivery + installation;

  const orderNo = await db.runTransaction(async (tx) => {
    const ref = db.doc('counters/orders'); const cur = (await tx.get(ref)).data()?.next ?? 2322;
    tx.set(ref, { next: cur + 1 }, { merge: true }); return `SO-${cur}`;
  });
  const orderRef = db.collection('orders').doc();
  const intent = await stripe().paymentIntents.create({
    amount: cents(total), currency: 'nzd', automatic_payment_methods: { enabled: true },
    receipt_email: customer.email, metadata: { kind: 'order', orderId: orderRef.id, orderNo },
  });
  const order: Order = {
    orderNo, customerId: req.auth.uid, customerName: customer.name, items, subtotal, delivery, installation, total,
    address: input.deliveryOption === 'collect' ? 'Click & collect — 18 Station Rd, Penrose' : input.address,
    deliveryOption: input.deliveryOption,
    payment: { status: 'pending', method: 'card', provider: 'stripe', intentId: intent.id, mode: intent.livemode ? 'live' : 'test' },
    fulfilment: 'new', createdAt: nowNZ(),
  };
  await orderRef.set(order);
  return { orderId: orderRef.id, orderNo, total, clientSecret: intent.client_secret };
});

export const payJob = onCall({ secrets: [STRIPE_KEY] }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in to pay.');
  const { jobId, deposit } = req.data as { jobId: string; deposit?: boolean };
  const job = (await db.doc(`jobs/${jobId}`).get()).data() as Job | undefined;
  if (!job || job.customerId !== req.auth.uid) throw new HttpsError('not-found', 'Job not found.');
  const total = job.parts.reduce((a, p) => a + p.qty * p.unit, 0) + job.payment.callOut;
  const amount = deposit ? Math.round(total * 0.3) : total;
  if (!deposit && job.status !== 'completed') throw new HttpsError('failed-precondition', 'You can pay once the repair is complete.');
  const intent = await stripe().paymentIntents.create({
    amount: cents(amount), currency: 'nzd', automatic_payment_methods: { enabled: true },
    metadata: { kind: deposit ? 'deposit' : 'job', jobId, jobNo: job.jobNo },
  });
  return { clientSecret: intent.client_secret, amount };
});

export const stripeWebhook = onRequest({ secrets: [STRIPE_KEY, STRIPE_WEBHOOK_SECRET, ...NOTIFY_SECRETS] }, async (req, res) => {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(req.rawBody, req.headers['stripe-signature'] as string, STRIPE_WEBHOOK_SECRET.value());
  } catch (err) { logger.warn('Bad Stripe signature', { err: String(err) }); res.status(400).send('Bad signature'); return; }

  if (event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed') {
    const pi = event.data.object as Stripe.PaymentIntent;
    const ok = event.type === 'payment_intent.succeeded';
    const { kind, orderId, jobId } = pi.metadata;
    if (kind === 'order' && orderId) {
      const order = await db.runTransaction(async (tx) => {
        const ref = db.doc(`orders/${orderId}`); const o = (await tx.get(ref)).data() as Order;
        if (!o || o.payment.status === 'paid') return null;               // idempotent: Stripe retries webhooks
        if (!ok) { tx.update(ref, { 'payment.status': 'failed' }); return null; }
        const prodRefs = o.items.map(i => db.doc(`products/${i.productId}`));
        const prods = await Promise.all(prodRefs.map(r => tx.get(r)));
        prods.forEach((p, i) => tx.update(prodRefs[i], { stock: Math.max(0, (p.data()?.stock ?? 0) - o.items[i].qty) }));
        tx.update(ref, { 'payment.status': 'paid', 'payment.amountPaid': (pi.amount_received || pi.amount) / 100, updatedAt: nowNZ() });
        return o;
      });
      if (order) await notify(order.customerId, TEMPLATES.order_confirmed(order.orderNo, money(order.total)), { orderNo: order.orderNo, template: 'order_confirmed', channels: ['email'] });
    }
    if ((kind === 'job' || kind === 'deposit') && jobId && ok) {
      const ref = db.doc(`jobs/${jobId}`); const job = (await ref.get()).data() as Job;
      const received = (pi.amount_received || pi.amount) / 100;   // what Stripe actually took — shown as "Paid amount"
      await ref.update({ payment: { ...job.payment, status: kind === 'job' ? 'paid' : 'deposit_requested', paidAt: nowNZ(), intentId: pi.id, method: 'card',
        ...(kind === 'job' ? { amountPaid: received } : { depositReceived: received }) }, updatedAt: nowNZ() });
      await notify(job.customerId, `Payment of ${money(pi.amount / 100)} received for ${job.jobNo}. Thank you!`, { jobNo: job.jobNo, template: 'payment_received', channels: ['email'] });
    }
  }
  res.json({ received: true });
});

export const onOrderUpdated = onDocumentUpdated({ document: 'orders/{orderId}', secrets: NOTIFY_SECRETS }, async (event) => {
  const b = event.data?.before.data() as Order | undefined; const a = event.data?.after.data() as Order | undefined;
  if (!a || !b || a.fulfilment === b.fulfilment) return;
  const label = { new: 'received', packed: 'packed and ready', out_for_delivery: 'out for delivery today', delivered: 'delivered' }[a.fulfilment];
  await notify(a.customerId, TEMPLATES.order_update(a.orderNo, label), { orderNo: a.orderNo, template: 'order_update', channels: ['email', 'sms'] });
});
