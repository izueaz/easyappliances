/** Domain vocabulary and pure helpers shared by the customer site and the admin console. */
import type { Fulfilment, Job, JobStatus, Message, MessageChannel, Product, Technician, TechStatus } from '@shared/types';
import type { IconName } from '../ui/Icon';

export const STATUS: Record<JobStatus, [string, string]> = {
  new: ['New', 'info'], assigned: ['Assigned', ''], in_progress: ['In progress', 'warn'],
  awaiting_parts: ['Awaiting parts', 'bad'], completed: ['Completed', 'ok'], cancelled: ['Cancelled', ''],
};
export const FUL: Record<Fulfilment, [string, string]> = {
  new: ['New', 'warn'], packed: ['Packed', 'info'], out_for_delivery: ['Out for delivery', 'info'], delivered: ['Delivered', 'ok'],
};
export const CH: Record<MessageChannel, [string, IconName]> = {
  push: ['Push', 'bell'], sms: ['SMS', 'message'], email: ['Email', 'mail'], inapp: ['In-app', 'bell'],
};
export const MSTAT: Record<Message['status'], string> = { sent: '', delivered: 'ok', opened: 'info', failed: 'bad' };
export const TSTAT: Record<TechStatus, [string, string]> = {
  available: ['Available', 'ok'], on_job: ['On job', 'warn'], en_route: ['En route', 'info'], off: ['Off today', ''],
};
export const CATS = ['Washing machines', 'Fridges & freezers', 'Ovens & cooktops', 'Dishwashers', 'Microwaves'];
export const SKILL_FOR: Record<string, string> = {
  'Washing machine': 'Washers', Dryer: 'Dryers', Fridge: 'Fridges', Freezer: 'Freezers', Oven: 'Ovens',
  Cooktop: 'Cooktops', Dishwasher: 'Dishwashers', Microwave: 'Microwaves',
};
export const APPL_ICON = (a: string): IconName => (({
  'Washing machine': 'washer', Dryer: 'washer', Fridge: 'fridge', Freezer: 'fridge', Oven: 'oven',
  Cooktop: 'oven', Dishwasher: 'dishwasher', Microwave: 'microwave',
} as Record<string, IconName>)[a] ?? 'wrench');

export const OPEN = (j: Job) => !['completed', 'cancelled'].includes(j.status);
export const jobTotal = (j: Job) => (j.parts || []).reduce((a, p) => a + p.qty * p.unit, 0) + (j.payment?.callOut ?? 89);

/** Product image: an uploaded URL, or one of the bundled prototype photos (public/img). */
const BUNDLED = new Set(['prod-washer-front', 'prod-washer-top', 'prod-fridge-french', 'prod-fridge-topmount', 'prod-dishwasher', 'prod-oven', 'prod-microwave', 'hero-technician', 'fault-washer']);
export const imgUrl = (key?: string) => (key && BUNDLED.has(key) ? `/img/${key}.jpg` : '');
export const productImg = (p?: Pick<Product, 'imageKey' | 'imageUrl'> | null) => p?.imageUrl || imgUrl(p?.imageKey);
export const bg = (url?: string) => (url ? { backgroundImage: `url("${url}")` } : undefined);
export const BUNDLED_IMAGES = [...BUNDLED].filter(k => k.startsWith('prod-'));

/** Photos to show for a job: Cloudinary URLs (Spark) or legacy inline photos. */
export const jobPhotos = (j: Job): string[] => (j.photoUrls?.length ? j.photoUrls : j.photos?.length ? j.photos : []);

/** One entry per notification event: per-channel copies are merged (same text within 2 minutes). */
export interface GroupedMessage extends Message { id: string; channels: MessageChannel[] }
export function groupMsgs(list: Array<Message & { id: string }>): GroupedMessage[] {
  const out: GroupedMessage[] = [];
  for (const m of list) {
    const g = out.find(x => x.text === m.text && Math.abs(new Date(x.at).getTime() - new Date(m.at).getTime()) < 120000);
    if (g) { if (!g.channels.includes(m.channel)) g.channels.push(m.channel); if (m.channel === 'inapp') { g.id = m.id; g.read = m.read; } }
    else out.push({ ...m, channels: [m.channel] });
  }
  return out;
}

/** Technician recommendation for a job: skill match 55 %, rating 25 %, light workload 20 %. */
export function recommend(job: Job, technicians: Array<Technician & { id: string }>, jobs: Array<Job & { id: string }>) {
  const load = (id: string) => jobs.filter(j => j.technicianId === id && OPEN(j)).length;
  return technicians
    .filter(t => t.active && t.status !== 'off')
    .map(t => {
      const skill = t.skills?.includes(SKILL_FOR[job.appliance] ?? '') ? 1 : 0;
      const score = Math.round(100 * (0.55 * skill + 0.25 * (t.rating / 5) + 0.2 * Math.max(0, 1 - load(t.id) / 5)));
      return { t, score, load: load(t.id) };
    })
    .sort((a, b) => b.score - a.score);
}

/** First response time in minutes (created → assigned) for each job that has been assigned. */
export const responseTimes = (jobs: Job[]) => jobs
  .map(j => { const a = (j.timeline || []).find(t => t.status === 'assigned'); return a ? (new Date(a.at).getTime() - new Date(j.createdAt).getTime()) / 60000 : null; })
  .filter((x): x is number => x != null && x >= 0);
export const fmtMinutes = (m: number | null) => (m == null ? '—' : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);
