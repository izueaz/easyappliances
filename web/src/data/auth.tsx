/**
 * Firebase Auth session + role. The role is the custom claim set by `npm run set-role` on a trusted computer;
 * a user without a claim is a customer (same default as firestore.rules).
 * users/{uid}.active == false (switched off by an admin) signs the user out — the rules block them anyway.
 * After a verified email change, the profile emails are synced to the new sign-in email.
 * New customers get a "verify your email" link; the rules refuse their bookings and orders until they click it.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  EmailAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, reauthenticateWithCredential, sendPasswordResetEmail,
  sendEmailVerification, signInWithEmailAndPassword, signOut as fbSignOut, updatePassword, updateProfile, verifyBeforeUpdateEmail, type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import type { Customer, Role } from '@shared/types';
import { auth, db } from '../lib/firebase';
import { nowNZ } from '../lib/time';

export interface Session { user: User | null; role: Role | null; name: string; loading: boolean; blocked: string; verified: boolean }

interface AuthApi extends Session {
  signIn(email: string, password: string): Promise<Role>;
  register(input: RegisterInput): Promise<void>;
  /** Send the "verify your email" link again. */
  resendVerification(): Promise<void>;
  /** Re-read the account after the person clicked the link; true once verified (the rules see it immediately). */
  checkVerified(): Promise<boolean>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  /** Re-enter the current password, then change password and/or start an email change (confirmed by a link). */
  changeLogin(input: { currentPassword: string; newEmail?: string; newPassword?: string }): Promise<{ emailLinkSentTo?: string; passwordChanged: boolean }>;
}
export interface RegisterInput {
  email: string; password: string; name: string; phone: string; address: string; suburb: string;
  type: 'residential' | 'commercial'; smsUpdates: boolean;
}

export const DEACTIVATED = 'This account has been deactivated. Please contact Easy Appliances on 09 555 0123 to restore access.';

const AuthCtx = createContext<AuthApi | null>(null);

async function roleOf(user: User, force = false): Promise<Role> {
  const token = await user.getIdTokenResult(force);
  const r = token.claims.role;
  return r === 'admin' || r === 'staff' || r === 'technician' ? r : 'customer';
}

/** Keep users/{uid}.email (and the customer profile) equal to the verified sign-in email. Rules allow only that value. */
async function syncEmail(user: User, profileEmail: string | undefined) {
  if (!user.email || profileEmail === user.email) return;
  await updateDoc(doc(db, 'users', user.uid), { email: user.email }).catch(() => undefined);
  const c = await getDoc(doc(db, 'customers', user.uid)).catch(() => null);
  if (c?.exists() && (c.data() as Customer).email !== user.email) await updateDoc(c.ref, { email: user.email }).catch(() => undefined);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ user: null, role: null, name: '', loading: true, blocked: '', verified: false });
  const unsubProfile = useRef<() => void>();

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    unsubProfile.current?.(); unsubProfile.current = undefined;
    if (!user) { setS(x => ({ user: null, role: null, name: '', loading: false, blocked: x.blocked, verified: false })); return; }
    const role = await roleOf(user);
    setS({ user, role, name: user.displayName || user.email || 'You', loading: false, blocked: '', verified: user.emailVerified });
    // Watch the profile: deactivation by an admin takes effect immediately; email changes are synced.
    unsubProfile.current = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      const p = snap.data() as { active?: boolean; email?: string } | undefined;
      if (p?.active === false) { setS(x => ({ ...x, blocked: DEACTIVATED })); void fbSignOut(auth); return; }
      if (snap.exists()) void syncEmail(user, p?.email);
    }, () => undefined);
  }), []);

  const api: AuthApi = {
    ...s,
    async signIn(email, password) {
      setS(x => ({ ...x, blocked: '' }));
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await getDoc(doc(db, 'users', cred.user.uid)).catch(() => null);
      if (profile?.exists() && profile.data().active === false) { await fbSignOut(auth); throw new Error(DEACTIVATED); }
      return roleOf(cred.user, true);
    },
    async register(i) {
      const cred = await createUserWithEmailAndPassword(auth, i.email.trim(), i.password);
      await updateProfile(cred.user, { displayName: i.name });
      const profile: Customer = {
        // the sign-in email as Firebase stored it (the rules compare the profile email with it)
        name: i.name, email: cred.user.email ?? i.email.trim(), phone: i.phone.trim(), address: i.address.trim(), suburb: i.suburb.trim(),
        city: 'Auckland', postcode: '', type: i.type, since: nowNZ().slice(0, 10),
        prefs: { push: i.smsUpdates, sms: i.smsUpdates, email: true },
      };
      await setDoc(doc(db, 'customers', cred.user.uid), profile);
      await setDoc(doc(db, 'users', cred.user.uid), { email: cred.user.email ?? i.email.trim(), name: i.name, role: 'customer', active: true, createdAt: nowNZ() });
      setS({ user: cred.user, role: 'customer', name: i.name, loading: false, blocked: '', verified: false });
      await sendEmailVerification(cred.user, { url: `${window.location.origin}/dashboard` }).catch(() => undefined);
    },
    async resendVerification() {
      if (!auth.currentUser) throw new Error('Sign in again first.');
      await sendEmailVerification(auth.currentUser, { url: `${window.location.origin}/dashboard` });
    },
    async checkVerified() {
      const u = auth.currentUser;
      if (!u) return false;
      await u.reload();
      if (u.emailVerified) await u.getIdToken(true);   // fresh token carries email_verified for the rules
      setS(x => ({ ...x, verified: u.emailVerified }));
      return u.emailVerified;
    },
    async signOut() { await fbSignOut(auth); },
    async resetPassword(email) { await sendPasswordResetEmail(auth, email.trim()); },
    async changeLogin({ currentPassword, newEmail, newPassword }) {
      const user = auth.currentUser;
      if (!user?.email) throw new Error('Sign in again first.');
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
      let passwordChanged = false;
      if (newPassword) { await updatePassword(user, newPassword); passwordChanged = true; }
      let emailLinkSentTo: string | undefined;
      if (newEmail && newEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
        // The email only changes when the link sent to the NEW address is clicked; profiles sync at the next sign-in.
        await verifyBeforeUpdateEmail(user, newEmail.trim());
        emailLinkSentTo = newEmail.trim();
      }
      return { emailLinkSentTo, passwordChanged };
    },
  };
  return <AuthCtx.Provider value={api}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

export const isStaffRole = (r: Role | null) => r === 'staff' || r === 'admin';
