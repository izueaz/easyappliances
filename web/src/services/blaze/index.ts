/**
 * Blaze: the full design. Photos go to Firebase Storage; job numbers, assignment, payments and every
 * notification (push / SMS / email + the `messages` log) are done by the Cloud Functions in functions/.
 * That is why sendEmail() and notifyUser() do nothing here — calling them from a screen is still correct,
 * so the same screen works on both plans without sending anything twice.
 */
import { arrayUnion, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { NEXT_STATUS } from '@shared/constants';
import type { Job } from '@shared/types';
import { db } from '../../lib/firebase';
import { functions, storage } from '../../lib/firebase-blaze';
import { nowNZ } from '../../lib/time';
import { buildJob, getSettings, validatePhoto } from '../common';
import type { Backend, PaymentStart } from '../types';

export const blazeBackend: Backend = {
  mode: 'blaze',

  async uploadPhoto({ file, jobId, ownerUid }) {
    validatePhoto(file);
    const path = `jobs/${jobId}/photos/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    // storage.rules: images only, < 5 MB, ownerUid metadata must be the uploader.
    // The Blaze path is web-only for now, so `file` is a browser File (not a phone { uri } photo).
    const snap = await uploadBytes(ref(storage(), path), file as Blob, { contentType: file.type, customMetadata: { ownerUid } });
    return { url: await getDownloadURL(snap.ref), path };
  },

  async sendEmail() { return 'handled-by-server'; },

  async notifyUser() { return { inApp: false, email: 'handled-by-server' }; },

  async createPayment(input): Promise<PaymentStart> {
    if (input.kind === 'order') {
      const { kind: _kind, ...cart } = input;
      const res = await httpsCallable<typeof cart, { orderId: string; orderNo: string; total: number; clientSecret: string }>(functions(), 'createCheckout')(cart);
      return { type: 'clientSecret', clientSecret: res.data.clientSecret, amount: res.data.total, reference: res.data.orderNo, orderId: res.data.orderId, confirmedBy: 'webhook' };
    }
    const res = await httpsCallable<{ jobId: string; deposit: boolean }, { clientSecret: string; amount: number }>(functions(), 'payJob')({ jobId: input.jobId, deposit: input.kind === 'deposit' });
    return { type: 'clientSecret', clientSecret: res.data.clientSecret, amount: res.data.amount, confirmedBy: 'webhook' };
  },

  async markPaid() {
    throw new Error('In blaze mode payments are confirmed automatically by the Stripe webhook.');
  },

  async requestDeposit(jobId, amount) {
    const snap = await getDoc(doc(db, 'jobs', jobId));
    const job = snap.data() as Job | undefined;
    if (!job) throw new Error('Job not found.');
    // The customer pays it with payJob({ deposit: true }); the webhook records it.
    await updateDoc(snap.ref, { payment: { ...job.payment, status: 'deposit_requested', deposit: amount }, updatedAt: nowNZ() });
  },

  async createServiceRequest(input) {
    const { callOutFee } = await getSettings();
    // jobNo is '' until the onJobCreated function assigns it (watch the job document for the number).
    const job = buildJob(input, { jobNo: '', callOut: callOutFee, mode: 'blaze' });
    await setDoc(doc(db, 'jobs', input.jobId), job);
    return { jobId: input.jobId, jobNo: '' };
  },

  async assignTechnician({ jobId, technicianId, slotIndex }) {
    await httpsCallable(functions(), 'assignTechnician')({ jobId, technicianId, slotIndex });
  },

  async updateJobStatus({ jobId, status, by }) {
    const snap = await getDoc(doc(db, 'jobs', jobId));
    if (!snap.exists()) throw new Error('Job not found.');
    const job = snap.data() as Job;
    if (job.status === status) return;
    if (!NEXT_STATUS[job.status].includes(status)) throw new Error(`A job cannot go from ${job.status} to ${status}.`);
    const at = nowNZ();
    // onJobUpdated sends the customer notification.
    await updateDoc(snap.ref, { status, updatedAt: at, timeline: arrayUnion({ status, at, by }) });
  },
};
