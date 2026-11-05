/**
 * Customer data for every customer screen (port of the customer half of web/src/data/store.tsx + data/booking.tsx):
 * own profile, jobs, orders, alerts and published products — exactly what firestore.rules let a customer read — plus the
 * booking draft and the shop cart (kept on this phone; prices are always re-read from Firestore at checkout).
 */
import { watchAlerts, type Alert } from '@core/alerts';
import type { CartLine, NativePhoto } from '@core/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BusinessSettings, Customer, Job, NotifyPrefs, Order, Product, Slot } from '@shared/types';
import { collection, doc, orderBy, query, where } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  products: Live<WithId<Product>[]>;
  orders: Live<WithId<Order>[]>;
  cart: Cart;
}
export interface Cart {
  lines: CartLine[];
  count: number;
  /** false if that would exceed max (the stock). */
  add(productId: string, qty: number, max: number): boolean;
  setQty(productId: string, qty: number): void;
  clear(): void;
}
const CART_KEY = 'ea.cart';
const Ctx = createContext<CustomerData | null>(null);

export function CustomerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? '';
  const me = useLiveDoc<Customer>(uid ? doc(db, 'customers', uid) : null, `customer:${uid}`);
  const jobs = useLiveQuery<Job>(uid ? query(collection(db, 'jobs'), where('customerId', '==', uid)) : null, `my-jobs:${uid}`);
  // Settings and published products are public reads, so the shop and home page work before sign-in too.
  const settings = useLiveDoc<BusinessSettings>(doc(db, 'settings', 'business'), 'settings');
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [draft, setDraft] = useState<BookingDraft>(blank);
  // Rules: customers may only list published products, and only their own orders (same queries as the website).
  const products = useLiveQuery<Product>(query(collection(db, 'products'), where('published', '==', true)), 'products:published');
  const orders = useLiveQuery<Order>(uid ? query(collection(db, 'orders'), where('customerId', '==', uid), orderBy('createdAt', 'desc')) : null, `my-orders:${uid}`);

  const [lines, setLines] = useState<CartLine[]>([]);
  const cartLoaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(CART_KEY).then(v => { if (v) setLines(JSON.parse(v) as CartLine[]); }).catch(() => undefined)
      .finally(() => { cartLoaded.current = true; });
  }, []);
  useEffect(() => { if (cartLoaded.current) void AsyncStorage.setItem(CART_KEY, JSON.stringify(lines)).catch(() => undefined); }, [lines]);
  const add = useCallback((productId: string, qty: number, max: number) => {
    const have = lines.find(l => l.productId === productId)?.qty ?? 0;
    if (have + qty > max) return false;
    setLines(ls => ls.some(l => l.productId === productId)
      ? ls.map(l => (l.productId === productId ? { ...l, qty: l.qty + qty } : l))
      : [...ls, { productId, qty }]);
    return true;
  }, [lines]);
  const cart = useMemo<Cart>(() => ({
    lines, count: lines.reduce((a, l) => a + l.qty, 0), add,
    setQty: (productId, qty) => setLines(ls => ls.map(l => (l.productId === productId ? { ...l, qty } : l)).filter(l => l.qty > 0)),
    clear: () => setLines([]),
  }), [lines, add]);
  // A new unread in-app alert (status change, payment, message from the office) also shows as a phone notification.
  // Respects the customer's "Mobile app alerts" switch (prefs.push); the in-app list is always kept.
  const jobsRef = useRef(jobs.data);
  const ordersRef = useRef(orders.data);
  const pushOn = useRef(true);
  useEffect(() => { jobsRef.current = jobs.data; }, [jobs.data]);
  useEffect(() => { ordersRef.current = orders.data; }, [orders.data]);
  useEffect(() => { pushOn.current = me.data?.prefs?.push !== false; }, [me.data]);
  useEffect(() => {
    if (!uid) return;
    void notificationsReady();
    const track = newItemTracker<Alert>(a => a.id);
    return watchAlerts(uid, list => {
      setAlerts(list);
      const { fresh, summary } = track(list.filter(a => a.channel === 'inapp' && a.read === false));
      if (!pushOn.current) return;
      if (summary) void phoneNotify('Easy Appliances', `You have ${fresh.length} new updates.`, '/customer/alerts');
      else fresh.forEach(a => {
        const jobId = a.jobNo ? a.jobId ?? jobsRef.current.find(j => j.jobNo === a.jobNo)?.id : undefined;
        const orderId = a.orderNo ? ordersRef.current.find(o => o.orderNo === a.orderNo)?.id : undefined;
        void phoneNotify(a.jobNo ? `Job ${a.jobNo}` : a.orderNo ? `Order ${a.orderNo}` : 'Easy Appliances', a.text,
          jobId ? `/customer/job/${jobId}` : orderId ? `/customer/order/${orderId}` : '/customer/alerts');
      });
    }, 50);
  }, [uid]);

  const value = useMemo<CustomerData>(() => ({
    me, jobs, settings, alerts, draft, products, orders, cart,
    updateDraft: patch => setDraft(d => ({ ...d, ...patch })),
    resetDraft: () => setDraft(blank()),
  }), [me, jobs, settings, alerts, draft, products, orders, cart]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCustomer(): CustomerData {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCustomer outside CustomerProvider');
  return c;
}
