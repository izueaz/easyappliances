/**
 * The backend contract the screens use — shared by the web app and the Android app. Two implementations exist:
 *   spark/  — Firebase free plan: Cloudinary, EmailJS, Stripe Payment Links, in-app alerts, rules-enforced writes
 *   blaze/  — full design (web only for now): Firebase Storage + Cloud Functions in functions/
 * Screens must not import spark/ or blaze/ directly.
 */
import type { JobStatus, NotifyPrefs, Slot } from '../shared/types';

// ---------- photos ----------
/** A photo from a browser <input type="file"> (a File) or from the phone's camera/gallery picker. */
/** `base64` = the file's bytes: the phone's fetch (expo/fetch) can't upload a FormData part by file `uri`. */
export interface NativePhoto { uri: string; name: string; type: string; size: number; base64?: string }
export type PhotoFile = (Blob & { name: string }) | NativePhoto;

export interface UploadPhotoInput {
  file: PhotoFile;
  /** Firestore id of the job the photo belongs to (use newJobId() before the job exists). */
  jobId: string;
  ownerUid: string;
}
export interface UploadedPhoto {
  /** Displayable https URL. */
  url: string;
  /** Storage path (blaze only) — saved to job.photoPaths. Spark saves `url` to job.photoUrls. */
  path?: string;
}

// ---------- email ----------
export interface SendEmailInput {
  to: string;
  toName: string;
  subject: string;
  text: string;
  template: string;
  jobNo?: string | null;
  orderNo?: string | null;
}
/** 'handled-by-server' = blaze mode: the Cloud Function sends the email, so the client does nothing. */
export type EmailStatus = 'sent' | 'failed' | 'skipped' | 'handled-by-server';

// ---------- in-app + email notification ----------
export interface NotifyUserInput {
  customerId: string;
  template: string;
  text: string;
  jobNo?: string | null;
  orderNo?: string | null;
  /** Also email the customer if their prefs allow it (Spark). Default true. */
  email?: boolean;
  subject?: string;
}
export interface NotifyResult { inApp: boolean; email: EmailStatus }

// ---------- payments ----------
export interface CartLine { productId: string; qty: number }
export type CreatePaymentInput =
  | { kind: 'job' | 'deposit'; jobId: string }
  | { kind: 'order'; items: CartLine[]; deliveryOption: 'standard' | 'express' | 'collect'; installation: boolean; address: string };

export type PaymentStart =
  /** Spark: send the browser to a Stripe Payment Link. Staff confirm payment by hand (markPaid). */
  | { type: 'redirect'; url: string; amount: number; reference: string; orderId?: string; confirmedBy: 'staff' }
  /** Blaze: mount Stripe Elements with this clientSecret. The Stripe webhook confirms payment. */
  | { type: 'clientSecret'; clientSecret: string; amount: number; reference?: string; orderId?: string; confirmedBy: 'webhook' };

// ---------- jobs (writes that differ between plans) ----------
export interface ServiceRequestDraft {
  customerId: string; customerName: string; phone: string; address: string; suburb: string;
  appliance: string; brand: string; model: string; year: string | number;
  fault: string; errorCode: string;
  slots: Slot[];
  notify: NotifyPrefs;
}
export interface CreateServiceRequestInput {
  jobId: string;                  // from newJobId(), so photos can be uploaded first
  draft: ServiceRequestDraft;
  photos: UploadedPhoto[];
  by: string;                     // display name for the timeline
}
export interface AssignTechnicianInput { jobId: string; technicianId: string; slotIndex: number; by: string }
export interface UpdateJobStatusInput { jobId: string; status: JobStatus; by: string }

export interface Backend {
  readonly mode: 'spark' | 'blaze';
  uploadPhoto(input: UploadPhotoInput): Promise<UploadedPhoto>;
  sendEmail(input: SendEmailInput): Promise<EmailStatus>;
  notifyUser(input: NotifyUserInput): Promise<NotifyResult>;
  createPayment(input: CreatePaymentInput): Promise<PaymentStart>;
  /** Staff: record a payment seen in the Stripe dashboard (Spark). Blaze: the webhook does this — throws.
   *  'deposit' records a requested deposit; 'job' the final repair payment; 'order' a shop order (takes the stock).
   *  `amount` = what Stripe actually received (defaults to the amount due); the customer sees it as "Paid amount". */
  markPaid(target: { kind: 'job' | 'deposit' | 'order'; id: string; amount?: number }): Promise<void>;
  /** Staff: ask the customer for a deposit before ordering parts (sets payment.status = 'deposit_requested'). */
  requestDeposit(jobId: string, amount: number): Promise<void>;
  /** Returns the job number ("EA-1049"); in blaze mode it is assigned by onJobCreated, so it may be '' at first. */
  createServiceRequest(input: CreateServiceRequestInput): Promise<{ jobId: string; jobNo: string }>;
  assignTechnician(input: AssignTechnicianInput): Promise<void>;
  updateJobStatus(input: UpdateJobStatusInput): Promise<void>;
}
