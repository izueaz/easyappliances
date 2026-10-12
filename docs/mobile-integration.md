# The Android app (`mobile/`)

The Easy Appliances Android app is for **technicians** and **customers**. It uses the **same Firebase project, the same
Firebase JS library, the same security rules and the same data model** (`shared/types.ts`) as the website. It runs on the
**Spark (free) plan**: no Cloud Functions, no push server, no paid services. Office staff and admins use the website's
admin console; the app hands them over to it.

## 1. Stack

| Part | Choice |
|---|---|
| App | Expo SDK 57 · React Native 0.86 · React 19 · TypeScript (strict) |
| Navigation | Expo Router — every file in `mobile/src/app/` is a screen |
| Firebase | `firebase` JS SDK (Auth with AsyncStorage persistence, Firestore) — the same library as the web app |
| Shared logic | `core/` (booking transaction, status updates, notifications, payments, alerts, time) via `configureCore()` |
| Photos | `expo-image-picker` + `expo-image-manipulator` → Cloudinary unsigned preset |
| Payments | Stripe **test** Payment Links in a Chrome tab (`expo-web-browser`), returning into the app |
| Phone alerts | `expo-notifications`, **local** notifications only |
| Builds | EAS Build (free tier) → signed APK; signing key kept by Expo |

## 2. Folder map

```
mobile/
  app.json            name, package nz.easyappliances.app, scheme easyappliances, plugins, icons
  eas.json            build profiles: preview (APK for testers), production (Play Store bundle)
  metro.config.js     lets the app import ../core and ../shared
  .env.example        settings template (copy to .env.development / .env.production — never commit those)
  src/app/            screens (Expo Router)
    sign-in, index (sends each role to its area), account (change email/password), staff, payment-complete
    tech/             technician: jobs by day, availability, job detail (status, parts, notes, photos, maps, call)
    customer/         home, book → review, job tracking, alerts, settings, shop → product → checkout → order, pay-demo
  src/data/           auth (role from the custom claim), live Firestore hooks, customer data + cart, labels
  src/lib/            firebase setup, core-setup, env, photos, pay, local-notify
  src/ui/             design-system pieces (Button, Card, Field, Pill, Banner…) and brand tokens
```

## 3. Screens and their data

| Screen | Reads (exactly what the rules allow) | Writes / calls |
|---|---|---|
| Technician – My jobs | `jobs` where `technicianId == uid`; own `technicians/{uid}` | `technicians/{uid}.status` |
| Technician – Job | `jobs/{id}`, `jobs/{id}/internal` | `updateJobStatus()` (+ customer alert), `parts`, internal notes |
| Customer – Home / alerts | own `customers/{uid}`, `jobs`, `orders`, `messages` | `messages/{id}.read` |
| Customer – Book → Review | `settings/business` | `uploadPhoto()`, `createServiceRequest()` (EA- number transaction) |
| Customer – Job | own job | `createPayment()` (job / deposit) |
| Customer – Shop → Checkout → Order | published `products`, own `orders` | `createPayment({ kind: 'order' })` (re-priced from Firestore, SO- number) |
| Customer – Settings | own profile | name, phone, address, notification preferences |
| Staff / admin | — | opens the website sign-in (`/signin?next=/admin&email=…`) |

Roles come from the Auth custom claim set by `npm run set-role` — the app never changes a role.

## 4. How the Spark-only features work

**Photos.** Picked photos are shrunk to ≤ 1600 px JPEG and sent to Cloudinary as a base64 data URI. (SDK 57's `fetch` is
`expo/fetch`, which rejects React Native's `{ uri }` FormData parts with *"Unsupported FormDataPart implementation"*.)
Against the emulator without Cloudinary settings, a small data-URL copy is stored instead.

**Payments.** `lib/pay.ts` opens `https://<site>/app-pay?to=<Stripe link>&kind=&id=&ref=` with
`WebBrowser.openAuthSessionAsync`. That page accepts only Stripe links, marks the tab as "from the app" and forwards to
Stripe. After paying, Stripe sends the tab to `/payment-complete`, which opens `easyappliances://payment-complete?…`; Android
closes the tab and the app shows its own *Payment sent* screen. **Each Stripe test Payment Link must have** *After payment →
Don't show confirmation page → `https://easyappliances-c437c.web.app/payment-complete`*. Nothing reaches Firestore from
Stripe on Spark: staff check the Stripe dashboard and record the payment, entering the **amount received**
(`payment.amountPaid` / `payment.depositReceived`), which customers see as *Paid amount* (+ *Balance due* if short).

**Notifications.** Every alert is a `messages` row (in-app list, same as the web). While the app is open or recently used,
a new unread alert also shows as a **local** phone notification (technicians: new job, changed time, reassignment); tapping
it opens the job or order. It respects the customer's *Mobile app alerts* switch. A closed app catches up when reopened —
true background push needs a server (Blaze). Expo Go refuses `expo-notifications`, so there it is skipped.

**Offline (technicians).** Firestore's cache shows the last data with a *No signal* banner; changes are queued and sent
when the phone is back online while the app stays open.

## 5. Run it locally (emulators)

```powershell
fnm use 20
npm run emulators                       # repo root: auth 9099, firestore 8080, hosting 5000
npm run seed                            # 2nd terminal: sample data + demo sign-ins (password Passw0rd!)
cd mobile; npm install                  # run npm install INSIDE mobile/
copy .env.example .env.development      # EXPO_PUBLIC_USE_EMULATOR=true, EXPO_PUBLIC_EMULATOR_HOST=10.0.2.2
npx expo start                          # open in Expo Go on the Android emulator (press a)
```
On a real phone use your PC's Wi-Fi IP as `EXPO_PUBLIC_EMULATOR_HOST` and start the emulators bound to `0.0.0.0`.
Expo Go is fine for screens and data; phone notifications need a real build (section 6).

Checks before committing: `npx tsc --noEmit` and `npx expo lint` in `mobile/`; `npm run test:rules` at the root for any
rule change.

## 6. Build and share the app (live project)

1. `mobile/.env.production` holds the live, **public** settings (copy of `web/.env.production` with `VITE_` → `EXPO_PUBLIC_`
   and `EXPO_PUBLIC_USE_EMULATOR=false`). Upload them to EAS once, and again after any change:
   `npx eas-cli@latest env:push --environment preview --path .env.production --force`
2. `npx eas-cli@latest build --platform android --profile preview` → a signed APK and an install link
   (version code goes up automatically; Expo keeps the signing key).
3. Testers open the link on their Android phone, allow *install unknown apps*, and install. A new build installs over the
   old one and keeps them signed in.
4. **Team testers — Firebase App Distribution** (free on Spark; Android app `1:405633563692:android:da53e09431cb5d91daa589`,
   tester group alias `team`). Download the APK from the EAS build page, then:
   ```powershell
   npx firebase appdistribution:distribute <file.apk> --app 1:405633563692:android:da53e09431cb5d91daa589 `
     --groups team --release-notes "What changed" --project live
   npx firebase appdistribution:testers:add --group-alias team someone@gmail.com --project live   # add a tester
   ```
   Testers get an email, install Google's **App Tester** app once, and are told about every new build.
5. **Customers — the QR page** `https://easyappliances-c437c.web.app/app`: Android phones go to the link an admin pastes
   in *Admin › Settings › Android app download link* (paste each new build's link; the printed QR never changes).

Stripe stays in **test** mode: the app refuses a non-test link unless `EXPO_PUBLIC_STRIPE_ALLOW_LIVE=true`.

## 7. Gotchas we hit

- `process.env.EXPO_PUBLIC_X` must be written out in full (see `lib/env.ts`); an alias like `const e = process.env` works in
  development but is **empty in a release build**.
- After `npx expo install <pkg>`, restart Metro (`npx expo start --clear`) or it reports *Unable to resolve*.
- Typed routes regenerate when Metro starts; a new route can show a TypeScript error until then.
- `expo/fetch` FormData: send strings or Blobs, not `{ uri }` objects (photos above).
- The app and the phone's browser keep separate sign-ins — staff sign in to the website once; Chrome remembers them.

## 8. If the client moves to Blaze

FCM push to closed apps (store device tokens, send from `functions/src/notify.ts`), Stripe's native PaymentSheet with
PaymentIntents and the webhook (which already records the amount received), and Storage instead of Cloudinary — the screens
call the same `core/` services, so they don't change.
