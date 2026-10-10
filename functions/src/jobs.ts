/**
 * Service-request lifecycle.
 *  onJobCreated   — assigns the sequential job number and sends "booking received".
 *  assignTechnician (callable, staff) — validates and confirms a slot + technician.
 *  onJobUpdated   — sends the right notification whenever status or technician changes.
 */
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db, nowNZ } from './admin';
import { notify, NOTIFY_SECRETS } from './notify';
import { NEXT_STATUS, TEMPLATES } from './shared/constants';
import type { Job, Technician } from './shared/types';

const dayLabel = (ymd: string) =>
  new Date(ymd + 'T12:00:00').toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' });

export const onJobCreated = onDocumentCreated({ document: 'jobs/{jobId}', secrets: NOTIFY_SECRETS }, async (event) => {
  const snap = event.data; if (!snap) return;
  const job = snap.data() as Job;
  // Sequential, gap-free job numbers via a counter document (transaction = no duplicates).
  const jobNo = await db.runTransaction(async (tx) => {
    const ref = db.collection('counters').doc('jobs');
    const cur = (await tx.get(ref)).data()?.next ?? 1049;
    tx.set(ref, { next: cur + 1 }, { merge: true });
    tx.update(snap.ref, { jobNo: `EA-${cur}`, updatedAt: nowNZ() });
    return `EA-${cur}`;
  });
  const photos = job.photoCount ? ` and ${job.photoCount} photo${job.photoCount > 1 ? 's' : ''}` : '';
  await notify(job.customerId, TEMPLATES.booking_received(jobNo).replace(' —', `${photos} —`), {
    jobNo, template: 'booking_received', channels: ['email', ...(job.notify?.sms ? ['sms' as const] : [])],
  });
});

export const assignTechnician = onCall(async (req) => {
  const role = req.auth?.token.role;
  if (!req.auth || !['staff', 'admin'].includes(role)) throw new HttpsError('permission-denied', 'Only office staff can assign technicians.');
  const { jobId, technicianId, slotIndex } = req.data as { jobId: string; technicianId: string; slotIndex: number };
  if (!jobId || !technicianId) throw new HttpsError('invalid-argument', 'jobId and technicianId are required.');

  const [jobSnap, techSnap] = await Promise.all([db.doc(`jobs/${jobId}`).get(), db.doc(`technicians/${technicianId}`).get()]);
  if (!jobSnap.exists) throw new HttpsError('not-found', 'Job not found.');
  if (!techSnap.exists) throw new HttpsError('not-found', 'Technician not found.');
  const job = jobSnap.data() as Job; const tech = techSnap.data() as Technician;
  if (!['new', 'assigned'].includes(job.status)) throw new HttpsError('failed-precondition', `Job is already ${job.status}.`);
  if (!tech.active || tech.status === 'off') throw new HttpsError('failed-precondition', `${tech.name} is not on shift.`);
  const slot = job.slots[slotIndex ?? 0];
  if (!slot) throw new HttpsError('invalid-argument', 'Choose one of the customer’s preferred slots.');

  // Prevent double-booking the technician in the same window.
  const clash = await db.collection('jobs')
    .where('technicianId', '==', technicianId).where('confirmedSlot.date', '==', slot.date).get();
  if (clash.docs.some(d => d.id !== jobId && (d.data() as Job).confirmedSlot?.window === slot.window && !['completed', 'cancelled'].includes((d.data() as Job).status)))
    throw new HttpsError('already-exists', `${tech.name} already has a job ${dayLabel(slot.date)}, ${slot.window}.`);

  const at = nowNZ();
  await jobSnap.ref.update({
    technicianId, technicianName: tech.name, confirmedSlot: slot, status: 'assigned', updatedAt: at,
    timeline: FieldValue.arrayUnion({ status: 'assigned', at, by: req.auth.token.name ?? 'Office' }),
  });
  return { ok: true };
});

export const onJobUpdated = onDocumentUpdated({ document: 'jobs/{jobId}', secrets: NOTIFY_SECRETS }, async (event) => {
  const before = event.data?.before.data() as Job | undefined;
  const after = event.data?.after.data() as Job | undefined;
  if (!before || !after || !after.jobNo) return;

  // Guard illegal transitions written directly by a client (rules allow techs to set a few statuses).
  if (before.status !== after.status && !NEXT_STATUS[before.status].includes(after.status)) {
    await event.data!.after.ref.update({ status: before.status });
    return;
  }

  const tech = after.technicianName ?? 'Your technician';
  if (after.technicianId && after.technicianId !== before.technicianId && after.confirmedSlot) {
    const when = `${dayLabel(after.confirmedSlot.date)}, ${after.confirmedSlot.window}`;
    await notify(after.customerId, TEMPLATES.technician_assigned(after.jobNo, tech, when), { jobNo: after.jobNo, template: 'technician_assigned' });
    return;
  }
  if (before.status === after.status) return;
  if (after.status === 'in_progress') await notify(after.customerId, TEMPLATES.in_progress(tech, after.appliance), { jobNo: after.jobNo, template: 'status_change' });
  if (after.status === 'awaiting_parts') await notify(after.customerId, TEMPLATES.awaiting_parts(after.jobNo), { jobNo: after.jobNo, template: 'parts_eta', channels: ['email', 'sms'] });
  if (after.status === 'completed') await notify(after.customerId, TEMPLATES.completed(after.jobNo), { jobNo: after.jobNo, template: 'job_completed', channels: ['email', 'push'] });
});
