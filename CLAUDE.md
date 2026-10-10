# CLAUDE.md — Easy Appliances

Context for Claude Code. Read this first, then `README.md`, `docs/data-model.md`, `shared/types.ts` and `web/README.md`.

## Project
- **What**: Easy Appliances Web & Mobile Service Management System — COMP807 12-week industrial project (NZ, 2026).
- **Client**: Easy Appliances Ltd, Auckland appliance repair & sales. Today everything runs on email; customers wait
  24–48 h for a reply. The system replaces that with online booking, live tracking, notifications and an online shop.
- **Team**: Rapheal Okonkwo (PM, back end, system analyst — owns this repo’s Firebase side), Vivek Thapa (React web),
  Ashish Kumal (React Native / Expo mobile, QR), Rubin Maharjan (QA & docs). Supervisor reviews at weeks 4, 8, 12.
- **Method**: Hybrid Agile — 2-week inception, then 2-week Scrum sprints tracked in Jira (project key `KAN`).

## Architecture (decided 2026-10-10 — don’t change without asking)
We run on the **Firebase Spark (free) plan**: Auth, Firestore, Hosting, security rules. **No deployed Cloud Functions.**
The full functions-based design is kept and is demonstrated in the Emulator Suite; it goes live if the client enables Blaze.

| Concern | Spark (live, `VITE_BACKEND_MODE=spark`) | Blaze (full design, `VITE_BACKEND_MODE=blaze`) |
|---|---|---|
| Photos | Cloudinary unsigned preset → `job.photoUrls` | Firebase Storage → `job.photoPaths` |
| Email | EmailJS from the browser | SendGrid from `functions/src/notify.ts` |
| Alerts | In-app: `messages` rows + Firestore listener | FCM push + Twilio SMS + email |
| Payments | Stripe **test** Payment Links; staff mark paid | Stripe PaymentIntents + webhook |
| Job/order numbers, assign, status notifications | client writes, **re-checked by `firestore.rules`** | `onJobCreated`, `assignTechnician`, `onJobUpdated` |
| Roles | custom claims via `npm run set-role` (Admin SDK, trusted machine) | `setUserRole` callable |

- **Swappable services**: screens only call `web/src/services` — `uploadPhoto`, `sendEmail`, `notifyUser`, `createPayment`,
  `markPaid`, `createServiceRequest`, `assignTechnician`, `updateJobStatus` (+ `newJobId`, `watchAlerts`, `markAlertRead`).
  `services/spark/` and `services/blaze/` implement the same `Backend` interface (`services/types.ts`). In blaze mode
  `sendEmail`/`notifyUser` are no-ops because the functions already notify — screens call them in both modes.
- **Two rule sets / two configs**: `firestore.rules` + `firebase.json` = Spark (firestore + hosting).
  `firestore.blaze.rules` + `firebase.blaze.json` = full design (adds functions, storage). Keep both in step with
  `shared/types.ts`; each has its own test file in `tests/`.
- **Everything in the browser is public.** No secret keys in `VITE_*` vars. On Spark the rules ARE the backend.
- **Web**: React 18 + Vite 6 + TypeScript + Tailwind 3 + React Router 6, `firebase` JS SDK v10 (modular). Build to `web/dist`.
- **Mobile**: Expo (dev build) + React Native Firebase. See `docs/mobile-integration.md`. Must use the same services
  contract (port `web/src/services` or share it) and the same field names.
- **Data model**: `shared/types.ts` is the single source of truth. Never rename a field in one app only.
- **Stripe without a server** (checked 2026-10): `redirectToCheckout` was removed from Stripe.js, so a browser cannot create
  a Checkout session. Payment Links accept `client_reference_id` (job/order number) and `prefilled_email` URL params, but
  the amount is not tied to our job/order and nothing reaches Firestore without a webhook → staff verify in the Stripe
  dashboard and call `markPaid()`.

### Known limits of rules-only security (Spark)
- Rules can’t loop over lists: order line prices and photo URLs are not verified. Staff check an order before `markPaid`.
- A signed-in customer can bump a counter without creating a job → gaps in EA-/SO- numbers (never duplicates).
- Technician docs (incl. phone) are readable by any signed-in user. Fix later with a public `technicianProfiles` view if needed.
- Technician double-booking check is client-side only (two staff could race).
- Cloudinary preset and EmailJS public key can be abused by anyone who reads the bundle → restrict the preset
  (formats, 5 MB, folder) and EmailJS allowed origins; watch the free-tier quotas.
- Job `notes` field is deprecated — internal notes live in `jobs/{jobId}/internal/{noteId}` (customers can’t read it).

## Brand & UI
- Colours (priority): main **#305BAB**, secondary **#C5DBFE**, extra **#DDDDD8**. Tints: primary-dark #23447F,
  accent #7EA6E8, secondary-light #EAF2FF, surface #F5F5F2, extra-light #EBEBE7, extra-dark #9C9C94, ink #14213D.
  Tailwind names: `primary`, `primary-dark`, `accent`, `secondary`, `secondary-light`, `extra`, `extra-light`,
  `extra-dark`, `surface`, `ink`; `rounded-control` (10) / `rounded-card` (16).
- Font: Inter. 8-pt spacing grid. WCAG 2.1 AA contrast (`extra-dark` is for borders/icons, not body text on white).
- Source of truth for screens: Figma file `p0HPVVeElVPcnjqRaohCGa`, page **“Web App – Complete (24 pages)”**
  (F01–F13 customer, B01–B11 admin) and **“Mobile App”** (5 screens). Design-system components: Button, Status Badge,
  Input, Logo, Product Card, 36 line icons.
- Working reference implementation of every page and flow: `prototype/easy-appliances-prototype.html` (vanilla JS,
  same field names). Port its behaviour, not its code structure.

## Pages to build (web — Vivek)
Customer: Landing & storefront · Sign in · Create account · Customer dashboard · New service request (photos ≤ 10,
3 preferred slots) · Review & submit · Request submitted · Job tracking · Shop catalogue · Product detail ·
Cart & checkout (Payment Link on Spark) · Account settings (notification prefs) · Help & support.
Admin: Operations dashboard · Service requests + assign panel (`assignTechnician`) · Job detail (+ internal notes,
mark paid) · Schedule & dispatch board · Technicians · Customers · Communications log · Shop orders (mark paid, fulfil) ·
Products & inventory · Reports · Settings & users (Spark: show how to run `set-role`; Blaze: `setUserRole`).

## Commands (PowerShell, Node 20 — `fnm use 20`)
```powershell
npm install                        # root: pins firebase-tools 15.32.1 — always run it via npm scripts / npx
npm run test:functions             # compile functions + unit tests
npm run test:rules                 # Spark + Blaze rules tests in the Firestore emulator
npm run emulators                  # Spark emulators: auth 9099, firestore 8080, hosting 5000, UI 4000
npm run seed                       # in a 2nd terminal: sample data + 14 sign-ins (password Passw0rd!)
npm run emulators:blaze            # full design: adds functions 5001 + storage 9199 (demo of notifications/payments)
npm run set-role -- <email> <role> --emulator
cd web; npm install; npm run dev   # http://localhost:5173 (needs web/.env.development — copy web/.env.example)
npm run deploy:spark               # firestore rules/indexes + hosting (after `npm --prefix web run build`)
```
Gotcha: stop `npm run emulators` before `npm run test:rules` (both want port 8080).
Gotcha: run `npm install` **inside** each package folder. `npm --prefix <dir> install` from the root adds a bogus
`"<root>": "file:.."` dependency (a junction to the repo root).

Emulator sign-ins after `npm run seed`: customers = the seed emails (e.g. `sarah.m@gmail.com`), technicians
`james|hemi|sam|ana@easyappliances.test`, staff `mere@easyappliances.test`, admin `admin@easyappliances.test`.

## Conventions
- TypeScript strict everywhere. Dates: ISO strings with NZ offset (`nowNZ()` in functions and `web/src/lib/time.ts`),
  slot dates `YYYY-MM-DD`.
- Money in NZD dollars as numbers in Firestore; cents only when calling Stripe.
- Every notification goes through `notifyUser()` (web) / `functions/src/notify.ts` (Blaze) so it is logged in `messages`.
- Every new query needs an entry in `firestore.indexes.json`; every new collection or field a client writes needs rules
  in BOTH rule files + tests. Check a new negative test fails for the intended reason (a test can pass because of an
  unrelated denial).
- Settings come from `.env` files; only `.env.example` files are committed.
- In development always point web and mobile at the emulators (`VITE_USE_EMULATOR=true`).
- Work on feature branches (`feature/...`), small commits.

## Next tasks
1. **Rapheal**: create the free accounts and fill `web/.env.development` — Cloudinary (unsigned preset, restricted),
   EmailJS (one template with `to_email, to_name, subject, message, job_no, order_no`; allowed origins), Stripe test
   Payment Links (repair: customer chooses amount; shop). Create the real Firebase project (Spark) and its web app config.
2. **Vivek**: build the customer booking flow F05–F08 with `newJobId` → `uploadPhoto` → `createServiceRequest`, then
   job tracking with a live `onSnapshot` on the job + `watchAlerts`. Then admin B02–B03 with `assignTechnician`.
3. **Vivek**: cart & checkout with `createPayment({ kind: 'order', … })` → redirect; admin “mark paid” with `markPaid`.
4. **Ashish**: point the Expo app at the emulators; technician screens use `updateJobStatus` semantics (status +
   timeline entry, then a `messages` row with `jobId`).
5. **Rubin**: Playwright tests against the emulators: book → assign → in progress → complete → mark paid;
   shop → order → mark paid → fulfil. Add a rules test for every rule change.
6. **Later / Blaze demo**: `npm run emulators:blaze` + `VITE_BACKEND_MODE=blaze` to show automatic notifications,
   PaymentIntents and Storage uploads.
