/**
 * Accounts & roles.
 *  onUserCreated (Auth trigger) — new sign-ups get role=customer and a customers/{uid} doc.
 *  setUserRole (callable, admin) — promote someone to staff / technician / admin.
 */
import * as functionsV1 from 'firebase-functions/v1';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { auth, db, nowNZ } from './admin';
import type { Role } from './shared/types';

export const onUserCreated = functionsV1.region('australia-southeast1').auth.user().onCreate(async (user) => {
  await auth.setCustomUserClaims(user.uid, { role: 'customer' });
  const ref = db.doc(`customers/${user.uid}`);
  if (!(await ref.get()).exists) {
    await ref.set({
      name: user.displayName ?? '', email: user.email ?? '', phone: user.phoneNumber ?? '',
      address: '', suburb: '', city: 'Auckland', postcode: '', type: 'residential',
      since: nowNZ().slice(0, 10), prefs: { push: true, sms: true, email: true },
    }, { merge: true });
  }
});

export const setUserRole = onCall(async (req) => {
  if (req.auth?.token.role !== 'admin') throw new HttpsError('permission-denied', 'Only an admin can change roles.');
  const { uid, role } = req.data as { uid: string; role: Role };
  if (!['customer', 'staff', 'technician', 'admin'].includes(role)) throw new HttpsError('invalid-argument', 'Unknown role.');
  await auth.setCustomUserClaims(uid, { role });
  await auth.revokeRefreshTokens(uid);            // forces the new role on next sign-in
  return { ok: true };
});
