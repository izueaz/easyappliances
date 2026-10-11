/**
 * Customer data for every customer screen (port of the customer half of web/src/data/store.tsx + data/booking.tsx):
 * own profile, own jobs and in-app alerts — exactly what firestore.rules let a customer read — plus the booking draft.
 */
import { watchAlerts, type Alert } from '@core/alerts';
import type { NativePhoto } from '@core/types';
import type { BusinessSettings, Customer, Job, NotifyPrefs, Slot } from '@shared/types';
import { collection, doc, query, where } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../lib/firebase';
import { useAuth } from './auth';
import { useLiveDoc, useLiveQuery, type Live, type WithId } from './live';

export interface BookingDraft {
  appliance: string; brand: string; model: string; year: string; fault: string;
  photos: NativePhoto[]; slots: Slot[]; notify: NotifyPrefs | null;   // null = use the profile's preferences
}
const blank = (): BookingDraft => ({ appliance: 'Washing machine', brand: '', model: '', year: '', fault: '', photos: [], slots: [], notify: null });

interface CustomerData {
  me: Live<WithId<Customer> | null>;
  jobs: Live<WithId<Job>[]>;
  settings: Live<WithId<BusinessSettings> | null>;
  alerts: Alert[];
  draft: BookingDraft;
  updateDraft(patch: Partial<BookingDraft>): void;
  resetDraft(): void;
}
const Ctx = createContext<CustomerData | null>(null);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? '';
  const me = useLiveDoc<Customer>(uid ? doc(db, 'customers', uid) : null, `customer:${uid}`);
  const jobs = useLiveQuery<Job>(uid ? query(collection(db, 'jobs'), where('customerId', '==', uid)) : null, `my-jobs:${uid}`);
  const settings = useLiveDoc<BusinessSettings>(uid ? doc(db, 'settings', 'business') : null, 'settings');
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [draft, setDraft] = useState<BookingDraft>(blank);
  useEffect(() => (uid ? watchAlerts(uid, setAlerts, 50) : undefined), [uid]);

  const value = useMemo<CustomerData>(() => ({
    me, jobs, settings, alerts, draft,
    updateDraft: patch => setDraft(d => ({ ...d, ...patch })),
    resetDraft: () => setDraft(blank()),
  }), [me, jobs, settings, alerts, draft]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCustomer(): CustomerData {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCustomer outside CustomerProvider');
  return c;
}
