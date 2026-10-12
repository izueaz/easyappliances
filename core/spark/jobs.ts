/**
 * Spark: the writes Cloud Functions do in the full design (onJobCreated, assignTechnician, onJobUpdated),
 * done by the client. firestore.rules re-checks every one of them — the code here is for good UX, not security.
 */
import { arrayUnion, collection, doc, getDoc, getDocs, query, runTransaction, updateDoc, where } from 'firebase/firestore';
import { NEXT_STATUS } from '../../shared/constants';
import type { Job, Technician } from '../../shared/types';
import { assignedText, bookingText, buildJob, getSettings, statusMessage } from '../common';
import { getAuthInstance, getDb } from '../runtime';
import { dayLabel, nowNZ } from '../time';
import type { AssignTechnicianInput, CreateServiceRequestInput, UpdateJobStatusInput } from '../types';
import { notifyUser } from './notify';

export async function createServiceRequest(input: CreateServiceRequestInput): Promise<{ jobId: string; jobNo: string }> {
  const db = getDb();
  const user = getAuthInstance().currentUser;
  if (!user) throw new Error('Sign in to book a repair.');
  const { callOutFee } = await getSettings();
  const ref = doc(db, 'jobs', input.jobId);
  // The customer's own sign-in email is copied so a technician's status update can email them.
  const customerEmail = user.uid === input.draft.customerId ? user.email ?? undefined : undefined;

  const jobNo = await runTransaction(db, async (tx) => {
    const counter = doc(db, 'counters/jobs');
    const cur = ((await tx.get(counter)).data()?.next as number | undefined) ?? 1049;
    const job = buildJob(input, { jobNo: `EA-${cur}`, callOut: callOutFee, customerEmail, mode: 'spark' });
    tx.update(counter, { next: cur + 1 });
    tx.set(ref, job);
    return job.jobNo;
  });

  await notifyUser({ customerId: input.draft.customerId, jobNo, template: 'booking_received', text: bookingText(jobNo, input.photos.length) });
  return { jobId: ref.id, jobNo };
}

/** Office: same checks as the assignTechnician callable. */
export async function assignTechnician({ jobId, technicianId, slotIndex, by }: AssignTechnicianInput): Promise<void> {
  const db = getDb();
  const [jobSnap, techSnap] = await Promise.all([getDoc(doc(db, 'jobs', jobId)), getDoc(doc(db, 'technicians', technicianId))]);
  if (!jobSnap.exists()) throw new Error('Job not found.');
  if (!techSnap.exists()) throw new Error('Technician not found.');
  const job = jobSnap.data() as Job; const tech = techSnap.data() as Technician;
  if (!['new', 'assigned'].includes(job.status)) throw new Error(`Job is already ${job.status}.`);
  if (!tech.active || tech.status === 'off') throw new Error(`${tech.name} is not on shift.`);
  const slot = job.slots[slotIndex];
  if (!slot) throw new Error('Choose one of the customer’s preferred slots.');

  // Double-booking check. Without a server two staff could still race; the dispatch board shows clashes too.
  const clash = await getDocs(query(collection(db, 'jobs'), where('technicianId', '==', technicianId), where('confirmedSlot.date', '==', slot.date)));
  if (clash.docs.some(d => d.id !== jobId && (d.data() as Job).confirmedSlot?.window === slot.window && !['completed', 'cancelled'].includes((d.data() as Job).status)))
    throw new Error(`${tech.name} already has a job ${dayLabel(slot.date)}, ${slot.window}.`);

  const at = nowNZ();
  await updateDoc(jobSnap.ref, {
    technicianId, technicianName: tech.name, confirmedSlot: slot, status: 'assigned', updatedAt: at,
    // the rules only allow a timeline entry when the status changes (re-assigning keeps 'assigned')
    ...(job.status === 'new' ? { timeline: arrayUnion({ status: 'assigned', at, by }) } : {}),
  });
  const updated: Job = { ...job, confirmedSlot: slot };
  await notifyUser({ customerId: job.customerId, jobNo: job.jobNo, template: 'technician_assigned', text: assignedText(updated, tech.name) });
}

/** Office or the assigned technician moves a job on; the customer is told, as onJobUpdated does. */
export async function updateJobStatus({ jobId, status, by }: UpdateJobStatusInput): Promise<void> {
  const snap = await getDoc(doc(getDb(), 'jobs', jobId));
  if (!snap.exists()) throw new Error('Job not found.');
  const job = snap.data() as Job;
  if (job.status === status) return;
  if (!NEXT_STATUS[job.status].includes(status)) throw new Error(`A job cannot go from ${job.status} to ${status}.`);
  const at = nowNZ();
  await updateDoc(snap.ref, { status, updatedAt: at, timeline: arrayUnion({ status, at, by }) });

  const message = statusMessage(job, status);
  if (!message) return;
  // Recipient comes from the job: technicians cannot read customer profiles.
  await notifyUser(
    { customerId: job.customerId, jobNo: job.jobNo, ...message },
    { name: job.customerName, email: job.customerEmail, emailOptIn: job.notify?.email ?? true, jobId },
  );
}
