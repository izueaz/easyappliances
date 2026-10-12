# Data model — Firestore

One Firebase project, one Firestore database, shared by the **React web app**, the **Expo mobile app** and **Cloud Functions**.
Types live in `shared/types.ts`; this page explains who reads and writes what. The hosted prototype uses exactly these
collection and field names, so `seed/seed.json` loads straight into Firestore.

| Collection | Document id | Created by | Read by | Written by |
|---|---|---|---|---|
| `customers` | Auth uid | `onUserCreated` (Auth trigger), completed by the customer | the customer, staff, technicians | the customer (own profile & prefs), staff |
| `technicians` | Auth uid | admin | any signed-in user (name/rating shown on tracking) | staff; a technician updates own `status`, `fcmTokens` |
| `jobs` | auto id | customer (web/mobile booking form) | the customer, the assigned technician, staff | `onJobCreated` adds `jobNo`; staff assign; technician updates status/notes/parts |
| `products` | slug | staff | everyone (published only) | staff |
| `orders` | auto id | `createCheckout` callable only | the customer, staff | Stripe webhook marks paid; staff change `fulfilment` |
| `messages` | auto id | `notify()` in Cloud Functions only | the customer (own), staff | functions only |
| `enquiries` | auto id | any signed-in user (help form) | staff | staff |
| `settings/business` | `business` | admin | everyone | admin |
| `counters/jobs`, `counters/orders` | fixed | seed script | — | functions only (transactions) |

## Job lifecycle

```
new ──assignTechnician──▶ assigned ──▶ in_progress ──▶ completed
 │                          │              │  ▲
 └──▶ cancelled ◀───────────┘              ▼  │
                                      awaiting_parts
```

Allowed transitions are in `shared/constants.ts → NEXT_STATUS`. `onJobUpdated` rejects any other transition and
sends exactly one notification per change:

| Change | Template | Channels |
|---|---|---|
| job created | `booking_received` | email (+ SMS if enabled) |
| technician assigned + slot confirmed | `technician_assigned` | customer’s preferences |
| → in_progress | `status_change` | customer’s preferences |
| → awaiting_parts | `parts_eta` | email + SMS |
| → completed | `job_completed` | email + push |
| order paid (Stripe webhook) | `order_confirmed` | email |
| order fulfilment changes | `order_update` | email + SMS |

Every send is logged as one `messages` document per channel — this is the "communications logged per customer, job
and issue" requirement, and it is what the admin **Communications** page lists.

## Roles (Firebase Auth custom claims)

`role` = `customer` (default for every sign-up) · `technician` · `staff` · `admin`. Set with the `setUserRole`
callable (admin only). Rules read `request.auth.token.role`.

## Photos

Production stores photos in Cloud Storage at `jobs/{jobId}/photos/{file}` (≤ 10 per job, ≤ 5 MB, images only — see
`storage.rules`) and writes the paths to `job.photoPaths`. The prototype keeps small inline previews in `job.photos`
instead because it has no file storage; drop that field when migrating.

## Indexes

`firestore.indexes.json` covers every query the apps make: a customer’s jobs/orders/messages by date, the dispatch
board (`confirmedSlot.date` + `technicianId`), the office queue (`status` + `createdAt`), the comms log by channel,
and the shop catalogue (`published` + `category` + `price`).

## Payments — what is recorded
- `jobs/{id}.payment`: `status` (`unpaid` → `deposit_requested` → `paid`), `callOut`, `deposit` (requested),
  `depositPaidAt` + `depositReceived` (deposit actually received), `paidAt` + `amountPaid` (final payment actually received).
- `orders/{id}.payment`: `status` (`pending` → `paid`), `paidAt`, `amountPaid`.
- Spark: staff copy the received amount from the Stripe dashboard when they record the payment (`markPaid`); Blaze: the
  Stripe webhook writes it from `amount_received`. Customers see it as **Paid amount** (and **Balance due** if short).
  Both rule files accept only numbers from 0 to 100,000, and only from staff.
