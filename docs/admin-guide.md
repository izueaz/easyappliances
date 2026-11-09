# Admin guide — accounts, roles and day-to-day admin

For the system owner and office admins of Easy Appliances. Everything here works on the free Firebase **Spark** plan; no
paid services are needed. Live site: https://easyappliances-c437c.web.app (Firebase project `easyappliances-c437c`).

## 1. Who can do what

| Role | Where they work | Can |
|---|---|---|
| **Customer** | Website, Android app | Book and track their own repairs, shop, pay (Stripe test mode), see their own orders and alerts |
| **Technician** | Android app (website `/tech` as a fallback) | See and update only the jobs assigned to them: status, parts, internal notes, availability |
| **Office staff** | Website admin console (`/admin`) | Requests, scheduling, customers, communications, orders, products, record payments |
| **Admin** | Website admin console | Everything staff can do, plus business settings, users (Active switch, password resets) and the Android app link |

Roles are enforced by the Firestore security rules, so the apps cannot be used to get around them.

## 2. The server key (owner only)

Some admin tasks use a Firebase **service-account key** (a JSON file). It is a master key, so:

- Store it at `%USERPROFILE%\.secrets\easy-appliances\serviceAccount.json` on the owner's own computer, in a folder only
  your Windows account can read.
- **Never** put it inside the project folder, in `web/`, in git, in email or in chat. The admin scripts refuse to run
  with a key stored inside the project.
- Only the admin scripts use it: `set-role`, `user`, `seed`, `live-accounts`.

## 3. Giving someone a role

Roles are set **only** on a trusted computer with the admin script. A browser or the app can never change a role.

```powershell
fnm use 20
npm run set-role -- someone@example.com technician --yes     # roles: customer | technician | staff | admin
```

This also creates the matching `users/`, `technicians/` or `customers/` record. Use `--emulator` instead of `--yes` to
practise against the local emulators.

## 4. Creating an account for someone

```powershell
npm run user -- create someone@example.com --name "Full Name" --yes
npm run set-role -- someone@example.com staff --yes
```

The password is random and never shown. The person sets their own with **Forgot password?** on the sign-in page (or the
admin sends a reset email, see section 6).

`npm run user -- sync --yes` adds missing profiles for accounts created another way.

## 5. User profiles and blocking

Each person has a profile `users/{uid}` with their name, email, role (a display copy) and an **Active** flag.
Switching **Active** off blocks the person everywhere (the security rules refuse them) and signs them out.

**Email verification (customers).** When a customer registers (website or Android app), Firebase emails them a
"verify your email" link. Until they open it, they can sign in and look around, but the security rules refuse their
repair bookings and shop orders, and a banner offers **I've verified** and **Resend email**. Staff can still book a
repair on a customer's behalf. Accounts created with `npm run user -- create` are unverified too; the person verifies
the same way (or their address is confirmed when the owner runs `npm run user -- update … --email`).

**Phone numbers** are saved with the country code, e.g. `+64 213301188` (picked from a list, NZ first; the leading 0 is
dropped). Older local numbers such as `021 330 1188` stay valid until the customer edits them.

## 6. Someone is locked out — which option?

| Situation | What to do |
|---|---|
| Forgot their password, still has their email | 1. They click **Forgot password?** on the sign-in page. |
| Forgot their password and asks the office | 2. Admin › Settings › Users › **Send password reset email** (Firebase's own email). |
| Lost access to their email, typo in the address, or a password must be set for them | 3. Owner runs `npm run user -- update <old email> --email <new email> --password --yes` — it asks for the new password privately, updates the profile, customer record and open jobs, and signs them out everywhere. |
| Must be blocked (left the company, abuse) — or unblocked | 4. Admin › Settings › Users › **Active** switch (admins only; you cannot switch yourself off). |
| Can sign in but can't book or order ("verify your email") | They open the link in the verification email (check spam), then click **I've verified**; **Resend email** sends a new link. |

People change their own email or password under **Account settings › Change email / password** (staff/admin:
Settings; technicians: My sign-in details). A new email is confirmed by a link and then synced to their profile.

## 7. Other routine admin tasks

- **Recording a payment** (Stripe has no webhook on Spark): find the payment in the Stripe dashboard by the job/order
  number, then in the admin console open the job or order, type the **amount received** and click **Record payment
  received**. Customers then see *Paid* and *Outstanding*.
- **New Android app build**: paste the new install link in **Admin › Settings › Android app download link**. The printed
  QR code (`/app`) never changes. Team testers get new builds through Firebase App Distribution (tester group `team`).
- **Business details and prices** (call-out fee, delivery, installation): **Admin › Settings › Business profile** (admins only).
