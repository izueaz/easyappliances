/** Job helpers and labels — same wording as web/src/lib/domain.ts so office, customer and technician see the same thing. */
import type { Fulfilment, Job, JobStatus, NotifyPrefs, Product, TechStatus } from '@shared/types';
import { WEB_URL } from '../lib/env';

export type Tone = 'info' | 'warn' | 'bad' | 'ok' | 'plain';

export const STATUS: Record<JobStatus, [string, Tone]> = {
  new: ['New', 'info'], assigned: ['Assigned', 'plain'], in_progress: ['In progress', 'warn'],
  awaiting_parts: ['Awaiting parts', 'bad'], completed: ['Completed', 'ok'], cancelled: ['Cancelled', 'plain'],
};
export const TSTAT: Record<TechStatus, [string, Tone]> = {
  available: ['Available', 'ok'], en_route: ['En route', 'info'], on_job: ['On job', 'warn'], off: ['Off today', 'plain'],
};

export const OPEN = (j: Job) => !['completed', 'cancelled'].includes(j.status);
export const jobTotal = (j: Job) => (j.parts || []).reduce((a, p) => a + p.qty * p.unit, 0) + (j.payment?.callOut ?? 89);
/** Cloudinary URLs (Spark) or legacy inline photos. */
export const jobPhotos = (j: Job): string[] => (j.photoUrls?.length ? j.photoUrls : j.photos?.length ? j.photos : []);
export const firstName = (name: string) => name.split(' ')[0] || name;

/** Scheduled jobs first, by date then time window; unscheduled last. */
export const bySlot = (a: Job, b: Job) =>
  (a.confirmedSlot?.date ?? '9').localeCompare(b.confirmedSlot?.date ?? '9') ||
  (a.confirmedSlot?.window ?? '').localeCompare(b.confirmedSlot?.window ?? '');

export const ORDINAL = ['1st', '2nd', '3rd'];
/** Notification channels a customer can switch (in-app is always on). Same list as the website. */
export const NOTIFY: [keyof NotifyPrefs, string, string][] = [
  ['email', 'Email', ''], ['push', 'Mobile app alerts', ''], ['sms', 'SMS', 'Available when SMS is enabled'],
];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The next n working days (Mon–Sat), starting tomorrow — same as the website's booking page. */
export function nextDays(n: number): string[] {
  const out: string[] = [];
  const d = new Date(); d.setHours(12);
  while (out.length < n) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) out.push(ymd(d)); }
  return out;
}
export const fmtDT = (iso?: string | null) => iso
  ? `${new Date(iso).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' })}, ${new Date(iso).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' })}`
  : '—';
export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : fmtDT(iso);
};

export const mapsUrl = (j: Pick<Job, 'address' | 'suburb'>) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${j.address}, ${j.suburb}, Auckland`)}`;
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

// ---------- shop (same as web/src/lib/domain.ts) ----------
export const CATS = ['Washing machines', 'Fridges & freezers', 'Ovens & cooktops', 'Dishwashers', 'Microwaves'];
export const FUL: Record<Fulfilment, [string, Tone]> = {
  new: ['New', 'warn'], packed: ['Packed', 'info'], out_for_delivery: ['Out for delivery', 'info'], delivered: ['Delivered', 'ok'],
};
/** Product photos bundled with the website (served from the live site), unless the product has its own imageUrl. */
const BUNDLED = new Set(['prod-washer-front', 'prod-washer-top', 'prod-fridge-french', 'prod-fridge-topmount', 'prod-dishwasher', 'prod-oven', 'prod-microwave']);
export const imgUrl = (key?: string) => (key && BUNDLED.has(key) ? `${WEB_URL}/img/${key}.jpg` : '');
export const productImg = (p?: Pick<Product, 'imageKey' | 'imageUrl'> | null) => p?.imageUrl || imgUrl(p?.imageKey);
