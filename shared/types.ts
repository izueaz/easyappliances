/**
 * Easy Appliances — shared data model.
 * ONE source of truth for the React web app, the Expo mobile app and Cloud Functions.
 * Every interface maps 1:1 to a Firestore collection (see docs/data-model.md).
 * The hosted prototype uses exactly these field names, so its data can be imported as-is.
 */

export type Role = 'customer' | 'staff' | 'technician' | 'admin';
export type Channel = 'push' | 'sms' | 'email';
/** What a `messages` log row can be. 'inapp' = the Spark-plan alert shown by a Firestore listener. */
export type MessageChannel = Channel | 'inapp';
export type ISODate = string;   // "2026-10-08T09:14:00+13:00"
export type YMD = string;       // "2026-10-08"

export type JobStatus = 'new' | 'assigned' | 'in_progress' | 'awaiting_parts' | 'completed' | 'cancelled';
export type Fulfilment = 'new' | 'packed' | 'out_for_delivery' | 'delivered';
export type TechStatus = 'available' | 'on_job' | 'en_route' | 'off';

export interface NotifyPrefs { push: boolean; sms: boolean; email: boolean }

/** customers/{uid} — document id = Firebase Auth uid */
export interface Customer {
  name: string; email: string; phone: string;
  address: string; suburb: string; city: string; postcode: string;
  type: 'residential' | 'commercial';
  since: YMD;
  prefs: NotifyPrefs;
  fcmTokens?: string[];           // device tokens registered by the mobile app
}

/** technicians/{uid} — document id = Firebase Auth uid of the technician */
export interface Technician {
  name: string; initials: string; role: string; years: number;
  zone: string; phone: string; skills: string[];
  rating: number; firstFixRate: number;
  status: TechStatus; active: boolean;
  fcmTokens?: string[];
}

export interface Slot { date: YMD; window: string }          // window e.g. "10:00 am – 12:00 pm"
export interface TimelineEntry { status: JobStatus; at: ISODate; by: string }
export interface PartLine { name: string; qty: number; unit: number }
export interface Note { by: string; at: ISODate; text: string }

/** jobs/{jobId} — one service request */
export interface Job {
  jobNo: string;                  // "EA-1042" — assigned by Cloud Function onJobCreated
  customerId: string; customerName: string; phone: string; address: string; suburb: string;
  customerEmail?: string;         // copied at booking so a technician's status update can email the customer (Spark)
  appliance: string; brand: string; model: string; year: string | number;
  fault: string; errorCode: string;
  photoCount: number;
  photoPaths?: string[];          // Storage paths jobs/{jobId}/photos/* (Blaze: Firebase Storage)
  photoUrls?: string[];           // https URLs of Cloudinary uploads (Spark)
  photos?: string[];              // inline data URLs — prototype only; never written by the apps
  slots: Slot[];                  // up to 3 preferred slots, in order
  confirmedSlot: Slot | null;
  technicianId: string | null; technicianName: string | null;
  status: JobStatus;
  createdAt: ISODate; updatedAt: ISODate;
  timeline: TimelineEntry[];
  parts: PartLine[];
  /** @deprecated Firestore cannot hide a field from the customer who owns the job.
   *  Internal notes now live in the subcollection jobs/{jobId}/internal/{noteId} (see InternalNote). */
  notes?: Note[];
  notify: NotifyPrefs;
  payment: {
    status: 'unpaid' | 'deposit_requested' | 'paid'; callOut: number; paidAt?: ISODate; method?: string; intentId?: string;
    deposit?: number;             // amount requested before ordering parts
    depositPaidAt?: ISODate;      // set when the deposit is received; the final bill deducts it
    depositReceived?: number;     // deposit actually received (Spark: staff copy it from Stripe; Blaze: the webhook)
    amountPaid?: number;          // final payment actually received — shown to the customer next to the total
  };
}

/** jobs/{jobId}/internal/{noteId} — office/technician notes; customers cannot read this subcollection */
export type InternalNote = Note;

/** products/{productId} */
export interface Product {
  name: string; brand: string; sku: string; category: string;
  condition: 'new' | 'refurbished';
  price: number; rrp: number; stock: number; published: boolean;
  rating: number; reviews: number;
  imageKey: string;               // prototype key; production uses imagePath in Storage
  imagePath?: string;
  imageUrl?: string;              // https image (e.g. Cloudinary) — shown before imageKey when present
  specs: Record<string, string>;
  description: string;
}

export interface OrderItem { productId: string; name: string; qty: number; price: number; imageKey?: string }

/** orders/{orderId} — created by the createCheckout callable, confirmed by the Stripe webhook */
export interface Order {
  orderNo: string; customerId: string; customerName: string;
  items: OrderItem[];
  subtotal: number; delivery: number; installation: number; total: number;
  address: string; deliveryOption: 'standard' | 'express' | 'collect';
  payment: {
    status: 'pending' | 'paid' | 'failed' | 'refunded'; method: string; provider: 'stripe'; intentId?: string; mode?: 'test' | 'live'; paidAt?: ISODate;
    amountPaid?: number;          // amount actually received (Spark: staff copy it from Stripe; Blaze: the webhook)
  };
  fulfilment: Fulfilment;
  createdAt: ISODate; updatedAt?: ISODate;
}

/** messages/{messageId} — communications log (FR: every notification logged per customer/job/issue) */
export interface Message {
  at: ISODate; channel: MessageChannel;
  customerId: string; recipient: string; to: string;
  jobNo: string | null; orderNo: string | null;
  jobId?: string;                 // Spark: lets the rules check a technician only messages their own job's customer
  template: string; text: string;
  status: 'sent' | 'delivered' | 'opened' | 'failed';
  providerId?: string;            // Twilio SID / SendGrid id / FCM message id
  read?: boolean;                 // in-app alerts: false until the customer opens it (Spark)
}

/** enquiries/{id} — help & support contact form */
export interface Enquiry { at: ISODate; customerId: string | null; name: string; email: string; subject: string; jobNo: string | null; message: string; status: 'open' | 'closed' }

/** settings/business — single document */
export interface BusinessSettings {
  name: string; gst: string; phone: string; email: string; address: string; hours: string;
  callOutFee: number; installationFee: number; freeDeliveryOver: number; expressDelivery: number;
  androidAppUrl?: string;         // https link the /app page (QR code) sends Android phones to — set by an admin
  iosAppUrl?: string;             // https link the /app page (QR code) sends iPhones to — set by an admin
}

export const COLLECTIONS = ['customers', 'technicians', 'jobs', 'products', 'orders', 'messages', 'enquiries', 'settings'] as const;
