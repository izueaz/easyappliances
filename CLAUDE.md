# CLAUDE.md — Easy Appliances

Context for Claude Code. Read this first, then `README.md`, `docs/data-model.md` and `shared/types.ts`.

## Project
- **What**: Easy Appliances Web & Mobile Service Management System — COMP807 12-week industrial project (NZ, 2026).
- **Client**: Easy Appliances Ltd, Auckland appliance repair & sales. Today everything runs on email; customers wait
  24–48 h for a reply. The system replaces that with online booking, live tracking, notifications and an online shop.
- **Team**: Rapheal Okonkwo (PM, back end, system analyst — owns this repo’s Firebase side), Vivek Thapa (React web),
  Ashish Kumal (React Native / Expo mobile, QR), Rubin Maharjan (QA & docs). Supervisor reviews at weeks 4, 8, 12.
- **Method**: Hybrid Agile — 2-week inception, then 2-week Scrum sprints tracked in Jira (project key `KAN`).

## Architecture (decided — don’t change without asking)
- **One Firebase project** for web, iOS and Android: Firestore, Auth (custom-claim roles), Storage, Cloud Functions
  (TypeScript, Node 20, `australia-southeast1`), FCM, Hosting.
- **Web**: React 18 + Vite + TypeScript + Tailwind, `firebase` JS SDK v10 (modular). Build to `web/dist`.
- **Mobile**: Expo (dev build) + React Native Firebase. See `docs/mobile-integration.md`.
- **Integrations**: Stripe (payments/deposits), Twilio (SMS), SendGrid (email) — called only from Cloud Functions,
  secrets in Secret Manager.
- **Data model**: `shared/types.ts` is the single source of truth. Never rename a field in one app only.
- Trusted writes (job numbers, notifications, payments, stock) happen in functions; clients never write `messages`,
  `orders` or `counters` (rules enforce this).

## Brand & UI
- Colours (priority): main **#305BAB**, secondary **#C5DBFE**, extra **#DDDDD8**. Tints: primary-dark #23447F,
  accent #7EA6E8, secondary-light #EAF2FF, surface #F5F5F2, extra-light #EBEBE7, extra-dark #9C9C94, ink #14213D.
- Font: Inter. 8-pt spacing grid. Radius 10 (controls) / 16 (cards). WCAG 2.1 AA contrast.
- Source of truth for screens: Figma file `p0HPVVeElVPcnjqRaohCGa`, page **“Web App – Complete (24 pages)”**
  (F01–F13 customer, B01–B11 admin) and **“Mobile App”** (5 screens). Design-system components: Button, Status Badge,
  Input, Logo, Product Card, 36 line icons.
- Working reference implementation of every page and flow: `prototype/easy-appliances-prototype.html` (vanilla JS,
  same field names). Port its behaviour, not its code structure.

## Pages to build (web)
Customer: Landing & storefront · Sign in · Create account · Customer dashboard · New service request (photos ≤ 10,
3 preferred slots) · Review & submit · Request submitted · Job tracking · Shop catalogue · Product detail ·
Cart & checkout (Stripe) · Account settings (notification prefs) · Help & support.
Admin: Operations dashboard · Service requests + assign panel (`assignTechnician` callable) · Job detail ·
Schedule & dispatch board · Technicians · Customers · Communications log · Shop orders · Products & inventory ·
Reports · Settings & users (roles via `setUserRole`).

## Commands
```bash
cd functions && npm install && npm run build && npm test     # compile + unit tests
firebase emulators:start                                      # auth 9099, firestore 8080, functions 5001, storage 9199, UI 4000
cd functions && FIRESTORE_EMULATOR_HOST=localhost:8080 npm run seed
cd tests && npm install && npm test                           # security rules
firebase deploy --only firestore,storage,functions
```

## Conventions
- TypeScript strict everywhere. Dates: ISO strings with NZ offset (`nowNZ()` in functions), slot dates `YYYY-MM-DD`.
- Money in NZD dollars as numbers in Firestore; cents only when calling Stripe.
- Every new notification goes through `functions/src/notify.ts` so it is logged.
- Every new query needs an entry in `firestore.indexes.json`; every new collection needs rules + a rules test.
- In development always point web and mobile at the emulators.

## Suggested first tasks for Claude Code
1. Run the commands above; run the rules tests and fix anything that fails.
2. Scaffold `web/` (Vite React TS + Tailwind with the brand tokens) with `src/lib/firebase.ts` connecting to emulators.
3. Build the customer booking flow (F05–F08) end to end against the emulator, then the admin assign flow (B02–B03).
4. Add Stripe Elements to checkout using `createCheckout` → `clientSecret`.
5. Write Playwright tests for: book → assign → complete → pay; shop → checkout → fulfil.
