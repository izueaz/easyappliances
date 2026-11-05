import type { JobStatus, Fulfilment } from './types';

export const STATUS_LABEL: Record<JobStatus, string> = {
  new: 'New', assigned: 'Assigned', in_progress: 'In progress',
  awaiting_parts: 'Awaiting parts', completed: 'Completed', cancelled: 'Cancelled',
};

/** Allowed job status transitions (enforced in Cloud Functions and mirrored in the UI). */
export const NEXT_STATUS: Record<JobStatus, JobStatus[]> = {
  new: ['assigned', 'cancelled'],
  assigned: ['in_progress', 'cancelled', 'new'],
  in_progress: ['awaiting_parts', 'completed'],
  awaiting_parts: ['in_progress', 'completed'],
  completed: [],
  cancelled: ['new'],
};

export const FULFILMENT_NEXT: Partial<Record<Fulfilment, Fulfilment>> = {
  new: 'packed', packed: 'out_for_delivery', out_for_delivery: 'delivered',
};

export const VISIT_WINDOWS = ['8:00 – 10:00 am', '10:00 am – 12:00 pm', '12:00 – 2:00 pm', '2:00 – 4:00 pm', '4:00 – 6:00 pm'];
export const APPLIANCES = ['Washing machine', 'Dryer', 'Fridge', 'Freezer', 'Oven', 'Cooktop', 'Dishwasher', 'Microwave'];
export const MAX_PHOTOS = 10;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Reject icons, thumbnails and files too small to be a usable photo of the appliance. */
export const MIN_PHOTO_EDGE = 320;
export const MIN_PHOTO_BYTES = 8 * 1024;

/** Notification templates — used by functions/src/notify.ts */
export const TEMPLATES = {
  booking_received: (jobNo: string) => `We’ve received request ${jobNo} — we’ll confirm a time within 30 minutes.`,
  technician_assigned: (jobNo: string, tech: string, when: string) => `${tech} will handle job ${jobNo}. Appointment confirmed: ${when}.`,
  in_progress: (tech: string, appliance: string) => `${tech} has started work on your ${appliance.toLowerCase()}.`,
  awaiting_parts: (jobNo: string) => `Parts update for ${jobNo}: we’ve ordered the part needed and will confirm a return visit.`,
  completed: (jobNo: string) => `Job ${jobNo} is complete. Your invoice is ready to pay online.`,
  order_confirmed: (orderNo: string, total: string) => `Order ${orderNo} confirmed — paid ${total}.`,
  order_update: (orderNo: string, state: string) => `Order ${orderNo}: ${state}.`,
} as const;
