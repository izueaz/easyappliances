/**
 * Customer data for every customer screen (port of the customer half of web/src/data/store.tsx + data/booking.tsx):
 * own profile, own jobs and in-app alerts — exactly what firestore.rules let a customer read — plus the booking draft.
 */
import { watchAlerts, type Alert } from '@core/alerts';
import type { NativePhoto } from '@core/types';
import type { BusinessSettings, Customer, Job, NotifyPrefs, Slot } from '@shared/types';
import { collection, doc, query, where } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { db } from '../lib/firebase';
import { newItemTracker, notificationsReady, phoneNotify } from '../lib/local-notify';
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
  // A new unread in-app alert (status change, payment, message from the office) also shows as a phone notification.
  const jobsRef = useRef(jobs.data);
  useEffect(() => { jobsRef.current = jobs.data; }, [jobs.data]);
  useEffect(() => {
    if (!uid) return;
    void notificationsReady();
    const track = newItemTracker<Alert>(a => a.id);
    return watchAlerts(uid, list => {
      setAlerts(list);
      const { fresh, summary } = track(list.filter(a => a.channel === 'inapp' && a.read === false));
      if (summary) void phoneNotify('Easy Appliances', `You have ${fresh.length} new updates.`, '/customer/alerts');
      else fresh.forEach(a => {
        const id = a.jobId ?? jobsRef.current.find(j => j.jobNo === a.jobNo)?.id;
        void phoneNotify(a.jobNo ? `Job ${a.jobNo}` : a.orderNo ? `Order ${a.orderNo}` : 'Easy Appliances', a.text,
          id ? `/customer/job/${id}` : '/customer/alerts');
      });
    }, 50);
  }, [uid]);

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
