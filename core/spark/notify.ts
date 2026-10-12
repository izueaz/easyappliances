/**
 * Spark: notifyUser() = an in-app alert (a `messages` row the customer's listener shows) + an email via EmailJS.
 * Every send is logged in `messages`, like functions/src/notify.ts. No SMS or push on the free plan.
 */
import { addDoc, collection, doc, getDoc } from 'firebase/firestore';
import type { Customer, Message } from '../../shared/types';
import { getDb } from '../runtime';
import { nowNZ } from '../time';
import type { NotifyResult, NotifyUserInput } from '../types';
import { sendEmail } from './email';

/** Who to notify. Staff/customers read it from customers/{id}; technicians pass it from the job (see jobs.ts). */
export interface Recipient { name: string; email?: string; emailOptIn: boolean }

export async function notifyUser(input: NotifyUserInput, known?: Recipient & { jobId?: string }): Promise<NotifyResult> {
  const db = getDb();
  let to: Recipient | undefined = known;
  if (!to) {
    const snap = await getDoc(doc(db, 'customers', input.customerId));
    if (!snap.exists()) return { inApp: false, email: 'skipped' };
    const c = snap.data() as Customer;
    to = { name: c.name, email: c.email, emailOptIn: c.prefs?.email ?? true };
  }

  const base: Omit<Message, 'channel' | 'to' | 'status'> = {
    at: nowNZ(), customerId: input.customerId, recipient: to.name,
    jobNo: input.jobNo ?? null, orderNo: input.orderNo ?? null,
    template: input.template, text: input.text,
    ...(known?.jobId ? { jobId: known.jobId } : {}),
  };
  await addDoc(collection(db, 'messages'), { ...base, channel: 'inapp', to: 'in-app', status: 'sent', read: false } satisfies Message);

  if (input.email === false || !to.emailOptIn || !to.email) return { inApp: true, email: 'skipped' };
  const subject = input.subject
    ?? (input.jobNo ? `Update on job ${input.jobNo}` : input.orderNo ? `Your order ${input.orderNo}` : 'Easy Appliances');
  const email = await sendEmail({ to: to.email, toName: to.name, subject, text: input.text, template: input.template, jobNo: input.jobNo, orderNo: input.orderNo });
  if (email === 'sent' || email === 'failed')
    await addDoc(collection(db, 'messages'), { ...base, channel: 'email', to: to.email, status: email } satisfies Message);
  return { inApp: true, email };
}
