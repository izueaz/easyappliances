# web/ — Easy Appliances React app

Vite + React 18 + TypeScript (strict) + Tailwind 3 + React Router 6 + Firebase JS SDK 10. Node 20.

```powershell
cd web
copy .env.example .env.development   # emulator defaults — fill in Cloudinary / EmailJS / Stripe links when you have them
npm install                          # run it INSIDE web/ (npm --prefix from the root adds a bogus file:.. dependency)
npm run dev                          # http://localhost:5173 — start the emulators first: `npm run emulators` in the repo root
npm run build                        # typecheck + build to web/dist (served by Firebase Hosting)
```

## Where things go
- `src/router.tsx` — add each page (F01–F13 customer, B01–B11 admin) as a route. Only a placeholder home exists.
- `src/lib/firebase.ts` — `auth`, `db` (connected to the emulators when `VITE_USE_EMULATOR=true`).
- `src/services/` — **every backend action goes through here**, never call Cloudinary, EmailJS, Stripe or functions directly:
  `uploadPhoto`, `sendEmail`, `notifyUser`, `createPayment`, `markPaid`, `createServiceRequest`, `assignTechnician`,
  `updateJobStatus`, `newJobId`, `watchAlerts`, `markAlertRead`. `VITE_BACKEND_MODE=spark|blaze` picks the implementation.
- Types: `import type { Job } from '@shared/types'`; constants: `@shared/constants` (statuses, templates, limits).
- Brand tokens in `tailwind.config.js`: `primary` #305BAB, `secondary` #C5DBFE, `extra` #DDDDD8 (+ dark/light tints),
  `surface`, `ink`; radius `rounded-control` (10) / `rounded-card` (16); font Inter. Keep text contrast WCAG AA
  (`extra-dark` #9C9C94 is for borders/icons, not body text on white).
- Plain reads and simple writes (lists, profile edits, product edits) use `db` directly — the rules decide what is allowed.
