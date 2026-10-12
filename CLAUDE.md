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
| Payments | Stripe **test** Payment Links; staff mark paid and enter the amount received | Stripe PaymentIntents + webhook |
| Job/order numbers, assign, status notifications | client writes, **re-checked by `firestore.rules`** | `onJobCreated`, `assignTechnician`, `onJobUpdated` |
| Roles | custom claims via `npm run set-role` (Admin SDK, trusted machine) | `setUserRole` callable |

- **Shared app logic (`core/`)**: the Spark service implementations, the `Backend` contract, alerts and time helpers
  live in top-level `core/`, shared by the web app and the Android app. Each app calls `configureCore()` once with its
  own Firebase instances and settings (web: `web/src/lib/core-setup.ts`). `core/` never uses `window`,
  `import.meta.env` or `process.env`. It is outside `shared/` on purpose (the functions build copies `shared/`).
  Web resolves it via the `@core` alias and points its `firebase/*` imports at `web/node_modules`.
- **Swappable services**: screens only call `web/src/services` — `uploadPhoto`, `sendEmail`, `notifyUser`, `createPayment`,
  `markPaid`, `createServiceRequest`, `assignTechnician`, `updateJobStatus` (+ `newJobId`, `watchAlerts`, `markAlertRead`).
  `services/spark/` and `services/blaze/` implement the same `Backend` interface (`services/types.ts`). In blaze mode
  `sendEmail`/`notifyUser` are no-ops because the functions already notify — screens call them in both modes.
- **Two rule sets / two configs**: `firestore.rules` + `firebase.json` = Spark (firestore + hosting).
  `firestore.blaze.rules` + `firebase.blaze.json` = full design (adds functions, storage). Keep both in step with
  `shared/types.ts`; each has its own test file in `tests/`.
- **Everything in the browser is public.** No secret keys in `VITE_*` vars. On Spark the rules ARE the backend.
- **Web**: React 18 + Vite 6 + TypeScript + Tailwind 3 + React Router 6, `firebase` JS SDK v10 (modular). Build to `web/dist`.
- **Mobile**: Android app in `mobile/` — Expo SDK 57 + Expo Router + the same `firebase` JS SDK (not React Native
  Firebase), calling the shared `core/` services. See `docs/mobile-integration.md`. Same field names, same rules.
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

## Web app (built — `web/src`)
- Customer (`pages/customer`, under `/`): Home · Sign in · Register · Dashboard · Book → Review → Submitted · Track ·
  Shop · Product · Checkout → Ordered · Account · Help. Payments: `/pay/demo` (emulator stand-in for a Payment Link)
  and `/payment-complete` (set as the Payment Link's after-payment redirect).
- Admin (`pages/admin`, under `/admin`, staff/admin only, lazy-loaded): Dashboard · Requests (+ AssignPanel via
  `?assign=<jobId>`) · Job (status, parts, internal notes, deposit, record payment, message) · Schedule · Technicians ·
  Customers · Communications (+ customer enquiries) · Orders (record payment, fulfil) · Products (edit + new) ·
  Reports · Settings (business profile admin-only, roles, connected services).
- Technician (`pages/tech`, `/tech`): own jobs, availability, status, parts, notes — web fallback; the Android app is
  the technicians' main tool.
- App hand-offs: `/app-pay` (the Android app opens Stripe through it; only Stripe links) and `/payment-complete`
  (sends an app payment back via `easyappliances://payment-complete`); `/signin?next=&email=` (staff from the app);
  `/forgot-password`.
- Look: `styles/design-system.css` is the prototype CSS ported verbatim (brand tokens, components, dark mode);
  `ui/` has the React versions of its pieces. Tailwind preflight is off.
- Data: `data/store.tsx` opens live listeners scoped per role (exactly what the rules allow); `data/auth.tsx` reads
  the role claim. Every screen updates in real time.
- Emulator-only stand-ins (never in production builds without the emulator flag): photos stored as small data URLs
  when Cloudinary isn't configured; `/pay/demo` when Stripe links aren't configured; EmailJS logs to the console.

## Android app (built — `mobile/src`, live as an APK)
- Technician: jobs by day, availability, job detail (status, parts, internal notes, photos, maps, call), offline queue.
- Customer: home, book with camera/gallery photos → review, live job tracking, alerts, settings, shop → product →
  checkout → order, pay (Chrome tab that returns into the app → `payment-complete` screen). Staff/admin: hand-over
  screen that opens the website's admin console.
- Local phone notifications from the Firestore listeners (`lib/local-notify.ts`; skipped in Expo Go).
- Live settings: `mobile/.env.production` (not committed) pushed to EAS env `preview`; builds with
  `npx eas-cli@latest build --platform android --profile preview` (Expo account `izuraphealo`, Expo keeps the key).
- Gotchas: write `process.env.EXPO_PUBLIC_X` in full (release builds inline only that); `expo/fetch` rejects `{ uri }`
  FormData parts (photos go as base64 data URIs); restart Metro after installing a package.

## Commands (PowerShell, Node 20 — `fnm use 20`)
```powershell
npm install                        # root: pins firebase-tools 15.32.1 — always run it via npm scripts / npx
npm run test:functions             # compile functions + unit tests
npm run test:rules                 # Spark + Blaze rules tests in the Firestore emulator
npm run emulators                  # Spark emulators: auth 9099, firestore 8080, hosting 5000, UI 4000
npm run seed                       # in a 2nd terminal: sample data + 14 sign-ins (password Passw0rd!)
npm run emulators:blaze            # full design: adds functions 5001 + storage 9199 (demo of notifications/payments)
npm run set-role -- <email> <role> --emulator          # live: --yes (server key, see admin guide)
npm run user -- create|update|sync|show ... --emulator   # account admin script (see admin guide)
cd web; npm install; npm run dev   # http://localhost:5173 (needs web/.env.development — copy web/.env.example)
cd web; npm run e2e                # Playwright: wipes + reseeds the emulators, runs the full journeys (emulators must be up)
npm run deploy:spark -- --project live   # firestore rules/indexes + hosting (after `cd web; npm run build`);
                                         # .firebaserc "default" is the emulator project, so always pass --project live
cd mobile; npx expo start          # Android app against the emulators (Expo Go); npx tsc --noEmit; npx expo lint
```
Gotcha: the e2e suite is serial and stateful (EA-1049 / SO-2322 are the first new numbers after the seed).
Gotcha: on Windows the Firestore emulator (HTTP/1.1) sometimes drops a request; the SDK resends after ~15–20 s.
Tests wait up to 30 s per step for this. If the emulator has run for hours and stalls often, restart it.
Gotcha: stop `npm run emulators` before `npm run test:rules` (both want port 8080).
Gotcha: run `npm install` **inside** each package folder. `npm --prefix <dir> install` from the root adds a bogus
`"<root>": "file:.."` dependency (a junction to the repo root).

Emulator sign-ins after `npm run seed`: customers = the seed emails (e.g. `sarah.m@gmail.com`), technicians
`james|hemi|sam|ana@easyappliances.test`, staff `mere@easyappliances.test`, admin `admin@easyappliances.test`.

## Accounts, roles and lock-outs (admin guide — Spark only, no paid services)
- **Server key** (service-account JSON): store it at `%USERPROFILE%\.secrets\easy-appliances\serviceAccount.json`
  (folder readable only by your Windows account). Never inside the project, never in `web/`, never in git — the scripts
  refuse a key stored inside the repo. Only the admin scripts (`set-role`, `user`, `seed`, `live-accounts`) use it.
- **Roles** are Auth custom claims, set ONLY on a trusted computer: `npm run set-role -- <email> <role> --yes`
  (`--emulator` for local). The rules never let a browser change a role (tested). It also creates the matching
  `users/`, `technicians/` or `customers/` record.
- **New account**: `npm run user -- create <email> --name "Full Name" --yes`, then set-role. The password is random and
  never shown — the person sets their own with “Forgot password?” or the admin’s reset button.
- **Profiles**: `users/{uid}` = name, email, role (display copy), `active`. `active: false` blocks the person everywhere
  (rules) and signs them out. `npm run user -- sync --yes` adds missing profiles for existing accounts.

**Someone is locked out — which of the four options?**
| Situation | Use |
|---|---|
| Forgot their password, still has their email | 1. They click **Forgot password?** on the sign-in page. |
| Forgot their password and asks the office | 2. Admin › Settings › Users › **Send password reset email** (Firebase’s own email, no key). |
| Lost access to their email / typo in the address / must set a password for them | 3. Owner runs `npm run user -- update <old email> --email <new email> --password --yes` (asks for the password privately; updates profile, customer record and open jobs; signs them out everywhere). |
| Must be blocked (left the company, abuse) — or unblocked | 4. Admin › Settings › Users › **Active** switch (admins only; you can’t switch yourself off). |
Users change their own email/password under **Account settings › Change email / password** (staff/admin: Settings;
technicians: `/tech` › My sign-in details); a new email is confirmed by a link and synced to their profile.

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

## Status & next tasks (13 Oct 2026)
Live on Spark: website https://easyappliances-c437c.web.app (project `easyappliances-c437c`) and the Android APK
(EAS build 6). Stripe stays in **test** mode.
1. **QR page** (roadmap phase 6): static page on the live site → Android download link / website; QR for technician cards.
2. **Firebase App Distribution** (phase 8): register the Android app in the console, upload the EAS APK, invite testers.
3. **Maestro phone tests** (phase 7, with Rubin): technician runs a job; customer books, shops, pays.
4. **Rubin**: extend the Playwright suite (deposit flow, cancel/reopen, product create) and keep a rules test for
   every rule change.
5. **Later / Blaze demo**: `npm run emulators:blaze` + `VITE_BACKEND_MODE=blaze` to show automatic notifications,
   PaymentIntents and Storage uploads (FCM push and Stripe PaymentSheet for the app need Blaze).