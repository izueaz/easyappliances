/**
 * Firebase Auth session + role. The role is the custom claim set by the seed / `npm run set-role`;
 * a user without a claim is a customer (same default as firestore.rules).
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signOut as fbSignOut, updateProfile, type User,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import type { Customer, Role } from '@shared/types';
import { auth, db } from '../lib/firebase';
import { nowNZ } from '../lib/time';

export interface Session { user: User | null; role: Role | null; name: string; loading: boolean }

interface AuthApi extends Session {
  signIn(email: string, password: string): Promise<Role>;
  register(input: RegisterInput): Promise<void>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
}
export interface RegisterInput {
  email: string; password: string; name: string; phone: string; address: string; suburb: string;
  type: 'residential' | 'commercial'; smsUpdates: boolean;
}

const AuthCtx = createContext<AuthApi | null>(null);

async function roleOf(user: User, force = false): Promise<Role> {
  const token = await user.getIdTokenResult(force);
  const r = token.claims.role;
  return r === 'admin' || r === 'staff' || r === 'technician' ? r : 'customer';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ user: null, role: null, name: '', loading: true });

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { setS({ user: null, role: null, name: '', loading: false }); return; }
    const role = await roleOf(user);
    setS({ user, role, name: user.displayName || user.email || 'You', loading: false });
  }), []);

  const api: AuthApi = {
    ...s,
    async signIn(email, password) {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return roleOf(cred.user, true);
    },
    async register(i) {
      const cred = await createUserWithEmailAndPassword(auth, i.email.trim(), i.password);
      await updateProfile(cred.user, { displayName: i.name });
      const profile: Customer = {
        name: i.name, email: i.email.trim(), phone: i.phone.trim(), address: i.address.trim(), suburb: i.suburb.trim(),
        city: 'Auckland', postcode: '', type: i.type, since: nowNZ().slice(0, 10),
        prefs: { push: i.smsUpdates, sms: i.smsUpdates, email: true },
      };
      await setDoc(doc(db, 'customers', cred.user.uid), profile);
      setS({ user: cred.user, role: 'customer', name: i.name, loading: false });
    },
    async signOut() { await fbSignOut(auth); },
    async resetPassword(email) { await sendPasswordResetEmail(auth, email.trim()); },
  };
  return <AuthCtx.Provider value={api}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}

export const isStaffRole = (r: Role | null) => r === 'staff' || r === 'admin';
