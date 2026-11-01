# Easy Appliances — Firebase back-end package

Back end for the **Easy Appliances Web & Mobile Service Management System** (COMP807 industrial project).
One Firebase project serves the React web app, the Android app (Expo) and the admin console.

```
firebase.json            Spark: Firestore + Hosting + emulator ports
firebase.blaze.json      full design: adds Functions + Storage
firestore.rules          Spark rules — role-based security that also enforces numbering, status machine, doc shapes
firestore.blaze.rules    rules for the functions-based design (functions do the trusted writes)
firestore.indexes.json   composite indexes for every app query
storage.rules            job photos ≤ 10 × 5 MB, images only
shared/                  data model (types.ts) + statuses, templates (constants.ts) — used by web, mobile, functions
functions/               Cloud Functions (TypeScript, Node 20, region australia-southeast1)
  src/jobs.ts            onJobCreated (job numbers), assignTechnician, onJobUpdated (notifications)
  src/payments.ts        createCheckout, payJob, stripeWebhook, onOrderUpdated
  src/notify.ts          FCM push + Twilio SMS + SendGrid email, every send logged to `messages`
  src/users.ts           onUserCreated (customer profile + role), setUserRole
  src/qr.ts              /qr → App Store / Google Play / web, by device
  src/seed.ts            loads seed/seed.json (+ emulator sign-ins); `npm run seed` from the root
  src/set-role.ts        sets a role claim with the Admin SDK (replaces setUserRole on Spark)
seed/seed.json           sample data — identical to the hosted prototype’s data
tests/                   Firestore security-rules tests (emulator)
prototype/               the hosted clickable prototype (single HTML file)
docs/data-model.md       collections, who reads/writes, job lifecycle, notifications
docs/admin-guide.md          accounts, roles, locked-out users, recording payments (owner/admins)
docs/mobile-integration.md   the Android app: structure, screens, payments, notifications, build & share
docs/android-roadmap.md      how the Android app was planned and built (phases, decisions)
CLAUDE.md                context for Claude Code / VS Code (start here)
web/                     React app scaffold + src/services (spark | blaze) — see web/README.md
core/                    shared app logic (Spark services, Backend contract, alerts, time) — used by web and mobile
mobile/                  Android app (Expo, technician + customer) — see docs/mobile-integration.md
```

## Plan: Spark first, Blaze later
The live system runs on the free **Spark** plan (Auth, Firestore, Hosting, rules — no deployed functions), with
Cloudinary photos, EmailJS email, Stripe test Payment Links and in-app alerts. The full functions-based design below is
kept and demonstrated in the Emulator Suite (`npm run emulators:blaze`). See CLAUDE.md › Architecture for the split.

## Quick start (Spark, local — Windows/PowerShell, Node 20)
```powershell
fnm use 20                      # or nvm; see .nvmrc
npm install                     # root: pinned firebase-tools
copy .firebaserc.example .firebaserc
npm run emulators               # terminal 1
npm run seed                    # terminal 2 — sample data + emulator sign-ins (password Passw0rd!)
npm run test:rules              # Spark + Blaze rules tests
cd web; copy .env.example .env.development; npm install; npm run dev
```

## Full set-up (Blaze design — about 15 minutes)

1. **Create the Firebase project** at console.firebase.google.com. For the full design upgrade to **Blaze** (Cloud
   Functions need it); on Spark skip Storage/Functions. Enable **Authentication** (Email/Password, Google, Apple),
   **Firestore** (production mode, region `australia-southeast1`), **Storage** and **Cloud Messaging**.
2. **Register the web app** in Project settings (the Android app uses the same web config; see `docs/mobile-integration.md`).
3. **Install tools**: Node 20, `npm i -g firebase-tools`, then `firebase login`.
4. **Link the folder**: `cp .firebaserc.example .firebaserc` and put your project id in it.
5. **Install & build functions**: `cd functions && npm install && npm run build` (also run `npm test`).
6. **Run everything locally**: `cp functions/.env.example functions/.env.local`, then from the root
   `firebase emulators:start` and in another terminal `cd functions && FIRESTORE_EMULATOR_HOST=localhost:8080 npm run seed`.
   Open the Emulator UI at http://localhost:4000.
7. **Rules tests**: `cd tests && npm install && npm test`.
8. **Secrets** (when ready for real SMS/email/payments — use Stripe *test* keys first):
   `firebase functions:secrets:set STRIPE_SECRET_KEY` (and `STRIPE_WEBHOOK_SECRET`, `TWILIO_ACCOUNT_SID`,
   `TWILIO_AUTH_TOKEN`, `SENDGRID_API_KEY`).
9. **Deploy**: Spark `npm run deploy:spark`; Blaze `npm run deploy:blaze` (uses `firebase.blaze.json`).
10. **First admin**: sign up in the web app, then from a trusted shell with a service-account key
    (`$env:GOOGLE_APPLICATION_CREDENTIALS="key.json"`): `npm run set-role -- you@example.com admin --yes`.
    On Blaze you can then use the `setUserRole` callable from the admin Settings page.

## Status (2026-10-10)
- Functions compile with `tsc` (strict) and their unit tests pass (Node 20).
- Rules tests run in the emulator: Spark edition (`tests/spark.rules.test.mjs`) and Blaze edition
  (`tests/firestore.rules.test.mjs`) — 40 tests, all passing.
- `web/` is a minimal scaffold (no feature pages yet) with the swappable `src/services` layer.
- Twilio, SendGrid and Stripe calls need your own accounts; with `DRY_RUN=true` messages are logged but not sent.
