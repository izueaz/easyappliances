/** Job helpers and labels — same wording as web/src/lib/domain.ts so office, customer and technician see the same thing. */
import type { Job, JobStatus, TechStatus } from '@shared/types';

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

export const mapsUrl = (j: Pick<Job, 'address' | 'suburb'>) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${j.address}, ${j.suburb}, Auckland`)}`;
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
