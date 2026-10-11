<p><img src="../web/public/email-logo.png" alt="Easy Appliances" width="306"></p>

# Building a Full-Stack Web App on Firebase’s Free Plan

*A mentor’s walkthrough of the Easy Appliances Web & Mobile Service Management System — front end, back end, testing and go-live on Firebase Spark.*

| | |
|---|---|
| **Learner** | Rapheal Izuchukwu Okonkwo — UI/UX Designer · Software Developer · AI Automation Expert · Graphic Designer |
| **Project** | COMP807 industrial project for Easy Appliances Ltd, Auckland (2026) |
| **Live site** | <https://easyappliances-c437c.web.app> |
| **Written** | 11 October 2026 — after the web app went live; before the Android app |

> **How to read this guide.** Every step has a **technical heading** (the words a developer, recruiter or supervisor will use), a short **technical view**, then an **💬 In plain words** box that explains the same idea as if to a friend. **How we did it** lists what was actually done on this project, and **🧭 Mentor’s note** gives the lesson worth keeping for your career. Links go to the official documentation.

## Contents
1. [The Big Picture](#1-the-big-picture)
2. [Foundations: Planning and Tooling](#2-foundations-planning-and-tooling)
3. [The Back End Without a Server](#3-the-back-end-without-a-server)
4. [The Front End](#4-the-front-end)
5. [Free Integrations Instead of Paid Features](#5-free-integrations-instead-of-paid-features)
6. [Quality: Testing Like a Professional](#6-quality-testing-like-a-professional)
7. [Delivery: Going Live](#7-delivery-going-live)
8. [Reflection for Your Portfolio](#8-reflection-for-your-portfolio)

---

## 1. The Big Picture

### 1.1 Solution Architecture: a serverless, Backend-as-a-Service (BaaS) web app
**Technical view.** A **single-page application (SPA)** built with React, served from **Firebase Hosting** (a CDN), using **Firebase Authentication** for identity and **Cloud Firestore** (a NoSQL document database) for data, with **Firestore Security Rules** as the server-side authorisation layer. Paid server features were replaced by third-party SaaS: **Cloudinary** (media), **EmailJS** (transactional email) and **Stripe Payment Links** (hosted checkout).

> 💬 **In plain words** — Most apps need a “kitchen” (a server) where the real work happens. We didn’t build or rent one. Instead we used Google’s Firebase as a ready-made kitchen: it stores the data, checks who people are, and publishes the website. Where Firebase charges money for an extra (sending email, taking payments, storing photos), we plugged in free services that do that one job well.

**How we did it**
- Customers book repairs, track jobs live, shop and pay; the office assigns technicians and runs the business from an admin console; technicians update their jobs.
- Everything runs on Firebase’s free **Spark** plan — no monthly bill.
- The same Firebase project will power the Android app next: one database, one set of rules.

| Layer | Technology | Job it does |
|---|---|---|
| Front end | React 18 + Vite + TypeScript | The screens people see and click |
| Identity | Firebase Authentication | Sign-in, passwords, roles |
| Database | Cloud Firestore | Jobs, customers, orders, messages — updates live |
| Security / “back end” | Firestore Security Rules | Decides who may read or change what |
| Hosting | Firebase Hosting | Publishes the website worldwide over HTTPS |
| Photos | Cloudinary | Stores and resizes repair photos |
| Email | EmailJS (+ Gmail) | Sends booking and status emails |
| Payments | Stripe Payment Links (sandbox) | Secure card payment pages |

### 1.2 Platform Choice: Firebase Spark (free) vs Blaze (pay-as-you-go)
**Technical view.** Spark gives Auth, Firestore, Hosting and Rules within free quotas but **no Cloud Functions** (server code). Blaze adds Functions, Storage and server push but needs a billing account. We designed for **Spark now, Blaze later** using a swappable service layer ([4.3](#43-adapter-pattern-a-swappable-service-layer-spark--blaze)).

> 💬 **In plain words** — Spark is the free tier: you can open the shop, but you can’t hire a back-office worker (server code) to run tasks behind the scenes. So we moved those tasks into the browser or the database’s own rulebook, and kept the original “back-office” code on the shelf, ready if the client upgrades.

> 🧭 **Mentor’s note** — Constraints breed good design. Being forced to put security into the database rules made the app **safer**: even someone who bypasses our website can’t break the rules.

Learn more: [Firebase pricing plans](https://firebase.google.com/pricing) · [What is Firebase?](https://firebase.google.com/docs)

---

## 2. Foundations: Planning and Tooling

### 2.1 Requirements Analysis & Prototype-Driven Development
**Technical view.** Requirements came from the client brief, a **Figma** design file (24 web pages, 5 mobile screens, a design system) and a clickable **HTML prototype**, which acted as an **executable specification**: we ported its behaviour and design tokens, not its code.

> 💬 **In plain words** — Before building a house you want the architect’s drawings and a show-home. Figma was the drawing; the prototype was the show-home you can walk through. We copied how the show-home behaves and looks, but built the real house properly.

**How we did it**
- Read the brief, data model and prototype end to end before writing code.
- Mapped every page: customer F01–F13, admin B01–B11, plus a technician view.
- Re-used the prototype’s CSS design system verbatim (brand colours `#305BAB`, `#C5DBFE`, `#DDDDD8`, Inter font, dark mode).

Learn more: [Figma design systems](https://help.figma.com/hc/en-us/articles/14552901442839)

### 2.2 Version Control with Git (branches and commits)
**Technical view.** **Git** tracks every change. Work happened on a **feature branch** (`feature/web-scaffold`) with small, descriptive **commits**, then was **merged** into `main`.

> 💬 **In plain words** — Git is a time machine for your project. Each commit is a saved checkpoint with a note; a branch is a safe copy where you can build without touching the official version; merging is when the finished work becomes official.

**How we did it** — Baseline commit, work on a branch, merged into `main` at the end (13 commits). A `.gitignore` keeps secrets and build output out of history.

Learn more: [Git basics](https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F)

### 2.3 Reproducible Toolchain (Node LTS, npm, pinned CLI)
**Technical view.** Pinned **Node.js 20 LTS** (`.nvmrc` + `engines`) via **fnm**, and pinned **firebase-tools** as a dev dependency run through **npm scripts** / `npx`.

> 💬 **In plain words** — Like agreeing everyone uses the same edition of the recipe book: same Node version, same Firebase tool version. That stops the classic “it works on my computer” problem.

> 🧭 **Mentor’s note** — Running `npm --prefix tests install` from the wrong folder made npm link the project to itself. We fixed it safely with `npm uninstall` instead of deleting files by hand. Always use the tool’s own undo.

Learn more: [Node.js releases](https://nodejs.org/en/about/previous-releases) · [fnm](https://github.com/Schniz/fnm)

### 2.4 Data Modelling: a Shared TypeScript Contract
**Technical view.** One file, `shared/types.ts`, defines every **collection** and **document** shape (Job, Customer, Order, Message, User profile…). Web, mobile and server code import it. Changes are **additive** only.

> 💬 **In plain words** — The official form templates for the business. Website, phone app and scripts all fill in the same forms, so data never gets mixed up between apps.

**How we did it** — Documents in collections like `jobs/{jobId}`, `customers/{uid}`; added fields as needed (`photoUrls`, `customerEmail`, `deposit`, `users.active`).

Learn more: [Firestore data model](https://firebase.google.com/docs/firestore/data-model)

### 2.5 Emulator-First Development (Firebase Local Emulator Suite)
**Technical view.** All development and testing ran against local **emulators** for Auth, Firestore and Hosting, populated by a **seed script** with sample data and demo accounts for every role.

> 💬 **In plain words** — A flight simulator for the app: we could crash it, reset it and replay scenarios on our own computer without touching real customers or the live database.

Learn more: [Firebase Local Emulator Suite](https://firebase.google.com/docs/emulator-suite)

---

## 3. The Back End Without a Server

### 3.1 Security Rules as the Backend (Authorisation & Validation)
**Technical view.** With no server code, **Firestore Security Rules** enforce **role-based access control (RBAC)**, **schema validation** (`keys().hasOnly` / `hasAll`), a **finite state machine** for job status, an append-only **audit timeline**, and **per-role field-level permissions**.

> 💬 **In plain words** — The database has a strict bouncer with a rulebook. Every read or write is checked: Who are you? Is this your job? May you change this field? Is “New → Completed” a legal jump? If not, the answer is no — even for someone sneaking around the website.

**How we did it**
- **Roles:** customer, technician, staff, admin — each sees and changes only what it should.
- **Shape checks:** a customer can’t create a job that is already “paid” or “assigned”.
- **Status rules:** only legal moves (New → Assigned → In progress → Completed), each with a timeline entry.
- **Internal notes** live in a sub-collection customers can’t read.

Learn more: [Security Rules overview](https://firebase.google.com/docs/firestore/security/get-started) · [Data validation](https://firebase.google.com/docs/firestore/security/rules-fields)

### 3.2 Sequential Numbering with Transactions (EA-1049, SO-2322)
**Technical view.** The client runs an atomic **transaction**: read a counter, create the job with the next number, increment the counter in the same commit. Rules use `get()` and `getAfter()` to prove the number matches the bump.

> 💬 **In plain words** — A deli ticket machine: you take ticket 1049 and the machine moves to 1050 in the same moment, so no two customers get the same number — and the rulebook checks the ticket really came from the machine.

> 🧭 **Mentor’s note** — Honest trade-off: without a server, someone could take a ticket and walk away, leaving a gap. Gaps are harmless; duplicates would not be. We documented it openly.

Learn more: [Transactions and batched writes](https://firebase.google.com/docs/firestore/manage-data/transactions)

### 3.3 Identity & Access Management: Custom Claims, Admin Scripts, Deactivation
**Technical view.** Roles are **custom claims** on the Auth token, set only by **Admin SDK** scripts on a trusted computer (`npm run set-role`, `npm run user`). A `users/{uid}` profile holds an `active` flag that the rules enforce everywhere. The **service-account key** lives outside the repository.

> 💬 **In plain words** — Job titles are printed on staff ID badges, and only the manager’s office (a trusted computer with the master key) can print badges. Nobody can write “Admin” on their own badge. If someone leaves, the admin flips their switch to “off” and every door stops opening.

**How we did it**
- Real team accounts (admin, staff, technicians, customers) in the emulator and the live project — no passwords in chat or code; people set their own via reset email.
- Self-service “Change email / password” (re-enter current password; new email confirmed by link).
- Admin user list: Active switch and “Send password reset email”.
- A four-option lock-out guide in the project docs.

Learn more: [Custom claims](https://firebase.google.com/docs/auth/admin/custom-claims) · [Admin SDK](https://firebase.google.com/docs/admin/setup)

---

## 4. The Front End

### 4.1 SPA Scaffold: React + Vite + TypeScript + React Router
**Technical view.** **React** components, **Vite** builds, **TypeScript (strict)**, **React Router** client-side routing, configuration via **environment variables** (`.env.development` for the emulator, `.env.production` for live).

> 💬 **In plain words** — React is a box of Lego bricks for screens; Vite is the fast workshop that assembles them; TypeScript is a spell-checker that catches mistakes before customers do; the router shows the right page for each web address.

Learn more: [React](https://react.dev/learn) · [Vite](https://vite.dev/guide/) · [TypeScript](https://www.typescriptlang.org/docs/)

### 4.2 Design System Implementation (UI/UX)
**Technical view.** The prototype’s CSS — **design tokens**, components, **dark mode** — was ported verbatim; React components (Button, StatusBadge, Stepper, Kpi, 36 line icons) mirror the Figma library. Contrast follows **WCAG 2.1 AA**.

> 💬 **In plain words** — Same paint colours, fonts and furniture as the approved design. We also checked text is dark enough to read — one grey was too light and was swapped.

Learn more: [WCAG contrast](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)

### 4.3 Adapter Pattern: a Swappable Service Layer (Spark ⇄ Blaze)
**Technical view.** Screens call one **service interface** — `uploadPhoto`, `sendEmail`, `notifyUser`, `createPayment`, `markPaid`, `assignTechnician`, `updateJobStatus` — with Spark and Blaze implementations chosen by a **feature flag** (`VITE_BACKEND_MODE`); the Blaze code is **lazy-loaded**.

> 💬 **In plain words** — A universal phone charger with swappable plugs. The phone (our screens) never changes; we just swap the plug from the free “Spark” socket to the paid “Blaze” socket if the client upgrades.

Learn more: [Adapter pattern](https://refactoring.guru/design-patterns/adapter)

### 4.4 Real-Time Data with Firestore Listeners
**Technical view.** Live `onSnapshot` listeners wrapped in React hooks and a **context provider**, each scoped to exactly what the rules let that role read.

> 💬 **In plain words** — No “refresh” button: every screen is subscribed to updates like a live sports score. When the office assigns a technician, the customer’s tracking page changes instantly.

Learn more: [Realtime updates](https://firebase.google.com/docs/firestore/query-data/listen)

### 4.5 The Pages: Customer Site, Admin Console, Technician View
> 💬 **In plain words** — Three doors into the same building: customers use the shop front, office staff the back office, technicians a simple job sheet. Each door only opens for the right people.

| Area | Pages |
|---|---|
| Customer (F01–F13) | Home & shop front, Sign in, Create account, Dashboard, Book a repair (photos, 3 time slots) → Review → Submitted, Live job tracking, Shop, Product, Checkout, Order status, Account, Help |
| Admin (B01–B11) | Operations dashboard, Service requests + Assign panel, Job detail (status, parts, notes, deposits, payments, messages), Schedule board, Technicians, Customers, Communications, Shop orders, Products, Reports, Settings & users |
| Technician | My jobs, availability, start / parts / complete, internal notes, call & map links, my sign-in |

---

## 5. Free Integrations Instead of Paid Features

### 5.1 Media Uploads: Cloudinary Unsigned Upload Preset
**Technical view.** The browser uploads directly using an **unsigned preset** (no secret key) with server-side controls: unguessable IDs, allowed formats, conversion to JPG, an **incoming transformation** limiting size to 1600 px, and no metadata extraction (phone photos can contain GPS).

> 💬 **In plain words** — Customers drop photos into a locked post box that only accepts pictures, shrinks big ones, turns iPhone formats into normal JPGs and throws away hidden location data. We keep only each photo’s web address.

Learn more: [Cloudinary upload presets](https://cloudinary.com/documentation/upload_presets)

### 5.2 Transactional Email: EmailJS with a Branded Template
**Technical view.** Client-side email via the EmailJS REST API with the **public key** only, a dedicated sender Gmail, a template with variables (`{{to_email}}`, `{{message}}`…), a hosted PNG logo, and “do not save private data”. Email failures never block a booking.

> 💬 **In plain words** — A mail-merge letter with the company logo, posted from a separate company mailbox. A test caught a missing “To:” field before any customer was affected.

> 🧭 **Mentor’s note** — We used a separate Gmail, not your personal one: the key that triggers emails is visible in the website code, so if it were ever misused your personal account stays safe.

Learn more: [EmailJS docs](https://www.emailjs.com/docs/)

### 5.3 Payments: Stripe Payment Links in Sandbox (Test Mode)
**Technical view.** Hosted checkout via **Payment Links** (“customers choose what to pay”, NZD), opened with a `client_reference_id` (job or order number) and redirecting to `/payment-complete`. Without a webhook (no server), staff **reconcile** in the Stripe dashboard and record payment. A code **guard** refuses any non-test link.

> 💬 **In plain words** — Instead of building our own card machine, we send customers to Stripe’s secure page with the job number attached; the office sees the payment and ticks “paid”. It’s practice mode — no real money — and the app refuses a real-money link by accident.

Learn more: [Stripe Payment Links](https://docs.stripe.com/payment-links) · [Test cards](https://docs.stripe.com/testing)

### 5.4 In-App Notifications
**Technical view.** Each event writes a `messages` document (`channel: inapp`, `read: false`); listeners power a bell badge and lists; rules let recipients change only `read`.

> 💬 **In plain words** — A noticeboard inside the app: updates get pinned there, the bell shows how many you haven’t read, and you can only mark your own notes as read.

---

## 6. Quality: Testing Like a Professional

### 6.1 Security Rules Unit Tests + Mutation Testing
**Technical view.** **55 rules tests** in the emulator (`@firebase/rules-unit-testing`). **Mutation testing**: each rule was deliberately broken to confirm a test failed.

> 💬 **In plain words** — We tried to break into our own building 55 ways and checked the bouncer stopped every attempt. Then we secretly removed parts of the rulebook to make sure the tests would notice. When one didn’t, we fixed the test.

Learn more: [Test security rules](https://firebase.google.com/docs/rules/unit-tests) · [Mutation testing](https://en.wikipedia.org/wiki/Mutation_testing)

### 6.2 End-to-End (E2E) Testing with Playwright
**Technical view.** **18 Playwright journeys** drive a real browser across roles against a reset, seeded emulator: book → assign → work → pay → record; shop → pay → fulfil; register; access control; deactivate/reactivate; password changes.

> 💬 **In plain words** — A robot that uses the website exactly like a customer, an office worker and a technician would, checking the right things appear.

> 🧭 **Mentor’s note — root-cause, don’t guess.** Some tests stalled randomly. Instead of adding retries, we read the network trace and found the local emulator occasionally drops a request on Windows (the live database doesn’t). The fix was letting tests wait long enough — and telling real bugs apart from tool hiccups.

Learn more: [Playwright](https://playwright.dev/docs/intro)

### 6.3 Production Smoke and Live Journey Tests
**Technical view.** On the live site: a **smoke test** per role, then a full **live journey** with real Cloudinary upload, EmailJS emails and Stripe sandbox payments (EA-1049, SO-2323).

> 💬 **In plain words** — After opening the shop we did a real walk-through: booked with a real photo, received the real emails, paid on Stripe’s practice page, and the office recorded it.

---

## 7. Delivery: Going Live

### 7.1 Environments, Secrets Management and Configuration
**Technical view.** Separate **environments** (emulator vs live) via `.firebaserc` aliases and env files. Only public values in the browser bundle; the service-account key in a locked folder outside the repo; scripts refuse keys inside it; bundles scanned for secrets before deploy.

> 💬 **In plain words** — Keep the practice kitchen and the real restaurant apart, and keep the master key in a safe at home — never taped to the shop door.

### 7.2 Deployment to Firebase Hosting (CLI workflow)
**Technical view.** Order: database + rules → seed data → accounts → **build** → **hosting deploy** → verify. **Cache-Control headers**: pages `no-cache`, hashed assets `immutable`. **Code-splitting** keeps the customer download small.

> 💬 **In plain words** — We opened the shop in the right order: foundations, stock, staff keys, then the doors. And we told browsers to always check for the newest page, so nobody sees an old site after an update.

Learn more: [Firebase Hosting](https://firebase.google.com/docs/hosting) · [Hosting headers](https://firebase.google.com/docs/hosting/full-config#headers)

### 7.3 Brand Assets: Logo Processing for Web and Email
**Technical view.** The client logo was trimmed and exported at **2× resolution** as PNG (email clients don’t support SVG), plus a **favicon** and **Apple touch icon**.

> 💬 **In plain words** — Your graphic-design skills in action: the logo was cleaned up and made crisp for phones, emails and the browser tab.

---

## 8. Reflection for Your Portfolio

### 8.1 Skills Demonstrated
| Your role | What this project shows |
|---|---|
| UI/UX Designer | Figma-to-code fidelity, design tokens, accessible contrast, flows for three roles, clear error and empty states |
| Software Developer | Full-stack SPA, NoSQL data modelling, security rules, transactions, unit / mutation / E2E testing, deployment |
| AI Automation Expert | Directing an AI pair-programmer (Claude Code): planning, reviewing, verifying, and capturing the workflow as a reusable skill |
| Graphic Designer | Logo preparation for web, email and app icons; branded email template |

### 8.2 Key Lessons
- **Security lives where the data lives.** Rules first, screens second.
- **Test the tests.** Mutation checks reveal tests that pass for the wrong reason.
- **Never put secrets in the browser, chat or Git.** Public keys are fine; private keys stay in a safe.
- **Design for the upgrade.** The adapter pattern makes Blaze a config change, not a rewrite.
- **Verify, then claim.** Every “done” was backed by a test result or a live check.
- **Explain the why.** Clients and teammates follow decisions they understand.

### 8.3 Glossary
| Term | Meaning |
|---|---|
| SPA | Single-page application — loads once, then swaps screens instantly |
| BaaS | Backend-as-a-Service — a ready-made back end (Firebase) instead of your own server |
| NoSQL / Firestore | A database of flexible documents grouped in collections |
| Security Rules | Server-side rules deciding who may read/write each document |
| Custom claims | Extra facts (like a role) stamped onto a user’s sign-in token |
| Transaction | Several database changes that succeed or fail together |
| Emulator | A local copy of a cloud service for safe development |
| E2E test | A test that uses the app like a real person, end to end |
| Mutation testing | Deliberately breaking code to prove tests catch it |
| Adapter pattern | One interface, swappable implementations |
| Environment variables | Settings supplied outside the code (e.g. emulator vs live) |
| CDN / Hosting | Servers worldwide that deliver your site quickly |
| Sandbox / test mode | Practice mode with no real money or real customers |

### 8.4 What Comes Next
The Android app (Expo / React Native) will reuse this same Firebase project, data model, rules and service logic — technician screens first, then customers. See [`android-roadmap.md`](android-roadmap.md).
