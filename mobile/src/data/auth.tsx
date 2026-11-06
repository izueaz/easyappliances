/**
 * Sign-in session + role — the same behaviour as the website (web/src/data/auth.tsx):
 *  - role = the custom claim set by `npm run set-role` on a trusted computer; no claim = customer
 *  - users/{uid}.active == false (switched off by an admin) signs the person out immediately
 *  - after a verified email change, the profile emails follow the new sign-in email
 *  - new customers get a "verify your email" link; the rules refuse their bookings and orders until they open it
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword, EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut as fbSignOut, updatePassword, updateProfile, verifyBeforeUpdateEmail, type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { nowNZ } from '@core/time';
import type { Customer, Role } from '@shared/types';
import { auth, db } from '../lib/firebase';

export interface Session { user: User | null; role: Role | null; name: string; loading: boolean; blocked: string; verified: boolean }

export interface RegisterInput {
  email: string; password: string; name: string; phone: string; address: string; suburb: string;
  type: 'residential' | 'commercial'; smsUpdates: boolean;
}

interface AuthApi extends Session {
  signIn(email: string, password: string): Promise<Role>;
  /** New customer account — the same records as the website's Register page (rules allow exactly these). */
  register(input: RegisterInput): Promise<void>;
  /** Send the "verify your email" link again. */
  resendVerification(): Promise<void>;
  /** Re-read the account after the link was opened; true once verified (the rules see it immediately). */
  checkVerified(): Promise<boolean>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  changeLogin(input: { currentPassword: string; newEmail?: string; newPassword?: string }): Promise<{ emailLinkSentTo?: string; passwordChanged: boolean }>;
}

export const DEACTIVATED = 'This account has been deactivated. Please contact Easy Appliances on 09 555 0123 to restore access.';

const AuthCtx = createContext<AuthApi | null>(null);

async function roleOf(user: User, force = false): Promise<Role> {
  const r = (await user.getIdTokenResult(force)).claims.role;
  return r === 'admin' || r === 'staff' || r === 'technician' ? r : 'customer';
}

async function syncEmail(user: User, profileEmail: string | undefined) {
  if (!user.email || profileEmail === user.email) return;
  await updateDoc(doc(db, 'users', user.uid), { email: user.email }).catch(() => undefined);
  const c = await getDoc(doc(db, 'customers', user.uid)).catch(() => null);
  if (c?.exists() && (c.data() as Customer).email !== user.email) await updateDoc(c.ref, { email: user.email }).catch(() => undefined);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ user: null, role: null, name: '', loading: true, blocked: '', verified: false });
  const unsubProfile = useRef<(() => void) | undefined>(undefined);

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    unsubProfile.current?.(); unsubProfile.current = undefined;
    if (!user) { setS(x => ({ user: null, role: null, name: '', loading: false, blocked: x.blocked, verified: false })); return; }
    const role = await roleOf(user);
    setS({ user, role, name: user.displayName || user.email || 'You', loading: false, blocked: '', verified: user.emailVerified });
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
      await sendEmailVerification(cred.user).catch(() => undefined);
    },
    async resendVerification() {
      if (!auth.currentUser) throw new Error('Sign in again first.');
      await sendEmailVerification(auth.currentUser);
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

/** Turn a thrown error into a message a person can act on (same wording as the website). */
export function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return 'You don’t have permission to do that.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'That email and password don’t match an account.';
  if (code === 'auth/email-already-in-use') return 'An account with this email already exists — sign in instead, or use “Forgot password?”.';
  if (code === 'auth/weak-password') return 'Choose a longer password (at least 6 characters).';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/too-many-requests') return 'Too many attempts — wait a minute and try again.';
  if (code === 'unavailable' || code === 'auth/network-request-failed') return 'Can’t reach the server — check your connection and try again.';
  return e instanceof Error ? e.message : 'Something went wrong — please try again.';
}
