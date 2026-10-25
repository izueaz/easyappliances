/** Logic shared by both plans and both apps — mirrors functions/src so every plan behaves the same. */
import { collection, doc, getDoc } from 'firebase/firestore';
import { MAX_PHOTO_BYTES, MAX_PHOTOS, TEMPLATES } from '../shared/constants';
import type { BusinessSettings, Job, JobStatus, Order, OrderItem, Product } from '../shared/types';
import { getDb } from './runtime';
import { dayLabel, nowNZ } from './time';
import type { CartLine, CreateServiceRequestInput, PhotoFile } from './types';

/** A Firestore id for a job that does not exist yet, so its photos can be uploaded first. */
export const newJobId = () => doc(collection(getDb(), 'jobs')).id;

export function validatePhoto(file: PhotoFile, alreadyAttached = 0): void {
  if (alreadyAttached >= MAX_PHOTOS) throw new Error(`You can attach up to ${MAX_PHOTOS} photos.`);
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image.`);
  if (file.size > MAX_PHOTO_BYTES) throw new Error(`${file.name} is larger than ${MAX_PHOTO_BYTES / 1024 / 1024} MB.`);
}

export async function getSettings(): Promise<BusinessSettings> {
  const snap = await getDoc(doc(getDb(), 'settings/business'));
  if (!snap.exists()) throw new Error('Business settings are missing (seed the database).');
  return snap.data() as BusinessSettings;
}

/** The job document a new request creates — the same shape in both plans (rules check it field by field). */
export function buildJob(input: CreateServiceRequestInput, opts: { jobNo: string; callOut: number; customerEmail?: string; mode: 'spark' | 'blaze' }): Job {
  const at = nowNZ();
  const { draft, photos } = input;
  const job: Job = {
    jobNo: opts.jobNo,
    customerId: draft.customerId, customerName: draft.customerName, phone: draft.phone,
    address: draft.address, suburb: draft.suburb,
    appliance: draft.appliance, brand: draft.brand, model: draft.model, year: draft.year,
    fault: draft.fault, errorCode: draft.errorCode,
    photoCount: photos.length,
    slots: draft.slots, confirmedSlot: null,
    technicianId: null, technicianName: null,
    status: 'new', createdAt: at, updatedAt: at,
    timeline: [{ status: 'new', at, by: input.by }],
    parts: [], notify: draft.notify,
    payment: { status: 'unpaid', callOut: opts.callOut },
  };
  if (opts.mode === 'spark') job.photoUrls = photos.map(p => p.url);
  else job.photoPaths = photos.map(p => p.path ?? p.url);
  if (opts.customerEmail) job.customerEmail = opts.customerEmail;
  return job;
}

export const bookingText = (jobNo: string, photoCount: number) => {
  const photos = photoCount ? ` and ${photoCount} photo${photoCount > 1 ? 's' : ''}` : '';
  return TEMPLATES.booking_received(jobNo).replace(' —', `${photos} —`);
};

/** Same rule as payJob: parts + call-out; a deposit is 30 % (or the amount staff requested).
 *  The final payment deducts a deposit that has already been received. */
export function jobAmount(job: Job, deposit: boolean): number {
  const total = job.parts.reduce((a, p) => a + p.qty * p.unit, 0) + job.payment.callOut;
  if (deposit) return job.payment.deposit ?? Math.round(total * 0.3);
  return job.payment.depositPaidAt ? Math.max(0, total - (job.payment.depositReceived ?? job.payment.deposit ?? 0)) : total;
}

/**
 * An order's money in one place (same numbers on the website and in the app): what was charged, what has been
 * received and what is still outstanding. Orders paid before amounts were recorded count as paid in full.
 */
export function orderMoney(o: Pick<Order, 'subtotal' | 'delivery' | 'installation' | 'total' | 'payment'>) {
  const paid = o.payment.amountPaid ?? (o.payment.status === 'paid' ? o.total : 0);
  return {
    subtotal: o.subtotal, delivery: o.delivery, installation: o.installation, total: o.total,
    paid, outstanding: Math.max(0, Math.round((o.total - paid) * 100) / 100),
  };
}

/** Amount actually received vs what was due (null = not recorded, e.g. paid before amounts were kept). */
export function paidSummary(due: number, paid?: number): { paid: number; balance: number } | null {
  if (paid == null) return null;
  return { paid, balance: Math.round((due - paid) * 100) / 100 };
}

/** Same pricing as createCheckout — from Firestore, never from the cart on screen. */
export async function priceCart(items: CartLine[], deliveryOption: 'standard' | 'express' | 'collect', withInstallation: boolean) {
  if (!items.length || items.length > 20) throw new Error('Your cart is empty.');
  const settings = await getSettings();
  const lines: OrderItem[] = await Promise.all(items.map(async ({ productId, qty }) => {
    const snap = await getDoc(doc(getDb(), 'products', productId));
    const p = snap.data() as Product | undefined;
    if (!p || !p.published) throw new Error('A product in your cart is no longer available.');
    if (!Number.isInteger(qty) || qty < 1 || qty > p.stock) throw new Error(`Only ${p.stock} ${p.name} left in stock.`);
    return { productId, name: p.name, qty, price: p.price, imageKey: p.imageKey };
  }));
  const subtotal = lines.reduce((a, i) => a + i.qty * i.price, 0);
  const delivery = deliveryOption === 'express' ? settings.expressDelivery
    : deliveryOption === 'standard' && subtotal < settings.freeDeliveryOver ? 29 : 0;
  const installation = withInstallation ? settings.installationFee : 0;
  return { lines, subtotal, delivery, installation, total: subtotal + delivery + installation };
}

/** The customer message for a status change — mirrors onJobUpdated. null = no message for this move. */
export function statusMessage(job: Job, status: JobStatus): { template: string; text: string } | null {
  const tech = job.technicianName ?? 'Your technician';
  if (status === 'in_progress') return { template: 'status_change', text: TEMPLATES.in_progress(tech, job.appliance) };
  if (status === 'awaiting_parts') return { template: 'parts_eta', text: TEMPLATES.awaiting_parts(job.jobNo) };
  if (status === 'completed') return { template: 'job_completed', text: TEMPLATES.completed(job.jobNo) };
  return null;
}

export const assignedText = (job: Job, techName: string) =>
  TEMPLATES.technician_assigned(job.jobNo, techName, `${dayLabel(job.confirmedSlot!.date)}, ${job.confirmedSlot!.window}`);

/** Stripe client_reference_id: letters, digits, dashes, underscores; ≤ 200 chars (invalid values are silently dropped). */
export const stripeRef = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 200);
