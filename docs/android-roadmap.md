# Easy Appliances — Android App Roadmap (Firebase Spark)

**Goal:** an Android app for **technicians** (first) and **customers** (second) that uses the *same* Firebase project,
data and security rules as the live web app — still on the free Spark plan.
**Branch:** `feature/android-app` (from `main`). **Folder:** `mobile/`. **Figma:** page “Mobile App” (5 screens).

> Legend — ✅ decided · ❓ needs your decision · 👤 you do this (account/console) · 🤖 Claude does this

## Progress (13 Oct 2026)

| Phase | Status |
|---|---|
| 0 Decisions · 1 Shared `core/` · 2 Foundation · 3 Technician app · 4 Customer app | ✅ done, verified on the emulator and on a phone |
| 5 Notifications | ✅ local phone notifications (device tokens deferred — useful only with Blaze push) |
| 8 Build & share (part 1) | ✅ EAS preview APK (build 6) installed and tested on a phone · App Distribution still to do |
| 9 Wrap up | ✅ docs (`docs/mobile-integration.md`), CLAUDE.md, merge to `main` |
| 6 QR page · 7 Maestro tests · 8 App Distribution | next |

Added after phone testing: customer **shop** (catalogue → checkout → order), payments that **return into the app**,
staff hand-over to the web admin console, and **Paid amount** (staff enter what Stripe received). Web: Sign out on every
page and a separate Forgot password page.

---

## Phase 0 — Decisions & tools (½ day)

| # | Item | Proposal |
|---|---|---|
| 0.1 | ✅ Firebase library | **The same Firebase JS SDK v10 as the web app** — no change. Firebase Spark plan throughout. (`docs/mobile-integration.md` is an older note written for the paid plan; it will be rewritten for Spark in Phase 9.) |
| 0.2 | ✅ Framework | Expo (React Native + TypeScript, Expo Router for screens) |
| 0.3 | ✅ App id | `nz.easyappliances.app` |
| 0.4 | ✅ Who uses it first | Technicians first (replaces the web `/tech` page), then customers |
| 0.5 | ✅ Distribution | Free: **APK via EAS Build + Firebase App Distribution** for testers. Google Play (one-off **US$25**) later, if wanted. |
| 0.6 | 👤 Tools | Install **Android Studio** (emulator) · free **Expo account** · an Android phone with the **Expo Go** app |
| 0.7 | 🤖 Firebase | Register the Android app in the live project (CLI), keep the emulator for development |

**Done when:** decisions confirmed, tools installed, branch created.

## Phase 1 — Shared code (1 day)

- 🤖 Move the web app's Spark service logic (create booking, update status, notify, payments, alerts) into a shared
  module both apps import, alongside `shared/types.ts` — one source of truth, so web and Android can't drift.
- 🤖 Platform adapters where they differ: photo upload (phone file URI → Cloudinary), opening payment links, storage.
- 🤖 Re-run all web tests to prove nothing changed (rules 55, e2e 18).

**Done when:** web app still passes every test using the shared module.

## Phase 2 — App foundation (1–2 days)

- 🤖 Expo project, brand theme (#305BAB / #C5DBFE / #DDDDD8, Inter), app icon + splash from the client logo.
- 🤖 Config from `EXPO_PUBLIC_*` env (emulator vs live), Android emulator talks to your PC’s emulators via `10.0.2.2`.
- 🤖 Sign in (email/password, stays signed in), role-based start screen, **deactivated users blocked**, forgot password,
  change email/password.

**Done when:** each role signs in on the Android emulator and lands on the right home screen.

## Phase 3 — Technician app ⭐ priority (2–3 days)

| Screen (Figma) | Does |
|---|---|
| Today’s jobs | Own jobs by date, status badges, availability switch (Available / En route / On job / Off) |
| Job detail | Customer, address (**open in Google Maps**), **tap to call**, fault + photos, Start / Awaiting parts / Complete, add parts, internal notes |
| My sign-in | Change email / password |

- Every status change notifies the customer (in-app + email), exactly like the web app.
- Works with a patchy signal: changes queue while offline and sync when back (shown clearly on screen).

**Done when:** a technician can run a whole job from the phone and the office/customer see it live on the web.

## Phase 4 — Customer app (3–4 days)

| Screen | Does |
|---|---|
| Home / dashboard | Active jobs, next appointment, notifications (bell with unread count) |
| Book a repair | Appliance, fault, **photos from camera or gallery** (≤ 10, Cloudinary), 3 preferred times, review, submit |
| Track my job | Live timeline, technician, parts & total, **Pay** (opens the Stripe test link, returns to the app) |
| Account | Profile, notification preferences, change email / password |
| (Optional) Shop | Browse + order — decide after the demo |

**Done when:** a customer books with phone photos, tracks it live and pays the test link.

## Phase 5 — Notifications on Spark (½ day)

- ✅ In-app alerts via live listeners (like the web) + email (EmailJS).
- 🤖 **Local** phone notifications while the app is open or recently used (no server needed).
- ❓ True background **push** needs a server (Blaze/Cloud Functions). We store device tokens now so push is a drop-in
  upgrade later.

## Phase 6 — QR code (½ day)

- 🤖 Spark has no `/qr` function → a small static page on the live site that sends Android phones to the APK/Play link
  and others to the website. 👤 Print the QR on technician cards.

## Phase 7 — Testing (1–2 days, alongside phases 3–4)

- 🤖 Unit tests for the shared module; all **rules tests** re-run (the phone uses the same rules).
- 🤖 **Maestro** end-to-end flows on the Android emulator: technician runs a job; customer books, tracks, pays.
- 🤖 Cross-app check: action on phone → visible on web, and the reverse.
- 👤 Real-device check on your phone (camera, calls, maps, offline).

## Phase 8 — Build & share (1 day)

- 👤 Free Expo account login · 🤖 **EAS Build** → signed **APK** (free tier).
- 🤖 Upload to **Firebase App Distribution** (free) → testers get an install link by email.
- ❓ Later: Google Play internal testing (US$25 one-off).

## Phase 9 — Wrap up (½ day)

- 🤖 Update `CLAUDE.md`, `docs/mobile-integration.md` (Spark version), the skill, and a user guide for technicians.
- 🤖 Merge `feature/android-app` → `main`.

---

## Decisions — confirmed 11 Oct 2026
All approved: Spark plan only · same Firebase library as the web app · technicians first, then customers ·
free APK distribution for now · Android Studio + free Expo account (Phase 0).

**Estimated total:** ~12–16 working days of build time, demo-ready after Phase 4.
