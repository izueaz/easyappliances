/**
 * Live data, scoped to what each role may read (firestore.rules):
 *  - everyone:  settings/business, published products
 *  - customer:  own profile, jobs, orders, messages; technicians (name/rating on tracking)
 *  - staff:     everything (the admin console)
 *  - technician: own jobs (see pages/tech)
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { collection, doc, limit, orderBy, query, where } from 'firebase/firestore';
import type { BusinessSettings, Customer, Enquiry, Job, Message, Order, Product, Technician } from '@shared/types';
import { db } from '../lib/firebase';
import { isStaffRole, useAuth } from './auth';
import { useLiveDoc, useLiveQuery, type WithId } from './hooks';

export const DEFAULT_SETTINGS: BusinessSettings = {
  name: 'Easy Appliances Ltd', gst: '', phone: '09 555 0123', email: 'help@easyappliances.co.nz',
  address: '18 Station Rd, Penrose, Auckland 1061', hours: 'Mon–Sat · 8 am – 6 pm',
  callOutFee: 89, installationFee: 79, freeDeliveryOver: 500, expressDelivery: 49,
};

interface Store {
  settings: BusinessSettings;
  products: Array<WithId<Product>>;
  productsLoading: boolean;
  /** Signed-in customer's own data (empty for staff). */
  me: WithId<Customer> | null;
  meLoading: boolean;
  jobs: Array<WithId<Job>>;
  orders: Array<WithId<Order>>;
  messages: Array<WithId<Message>>;
  technicians: Array<WithId<Technician>>;
  /** Staff only. */
  customers: Array<WithId<Customer>>;
  enquiries: Array<WithId<Enquiry>>;
  loading: { jobs: boolean; orders: boolean; messages: boolean; technicians: boolean; customers: boolean };
}

const StoreCtx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, role } = useAuth();
  const uid = user?.uid ?? null;
  const staff = isStaffRole(role);
  const customer = role === 'customer' && !!uid;
  const signedIn = !!uid && !!role;

  const settings = useLiveDoc<BusinessSettings>(doc(db, 'settings/business'), 'settings');
  // Staff see hidden products too; everyone else only published ones (the rules require that filter).
  const products = useLiveQuery<Product>(
    staff ? collection(db, 'products') : query(collection(db, 'products'), where('published', '==', true)),
    staff ? 'products:all' : 'products:published');

  const me = useLiveDoc<Customer>(customer ? doc(db, 'customers', uid!) : null, `me:${customer ? uid : ''}`);
  const jobs = useLiveQuery<Job>(
    staff ? query(collection(db, 'jobs'), orderBy('createdAt', 'desc'))
      : customer ? query(collection(db, 'jobs'), where('customerId', '==', uid), orderBy('createdAt', 'desc')) : null,
    staff ? 'jobs:all' : customer ? `jobs:${uid}` : 'jobs:none');
  const orders = useLiveQuery<Order>(
    staff ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'))
      : customer ? query(collection(db, 'orders'), where('customerId', '==', uid), orderBy('createdAt', 'desc')) : null,
    staff ? 'orders:all' : customer ? `orders:${uid}` : 'orders:none');
  const messages = useLiveQuery<Message>(
    staff ? query(collection(db, 'messages'), orderBy('at', 'desc'), limit(400))
      : customer ? query(collection(db, 'messages'), where('customerId', '==', uid), orderBy('at', 'desc'), limit(100)) : null,
    staff ? 'messages:all' : customer ? `messages:${uid}` : 'messages:none');
  const technicians = useLiveQuery<Technician>(signedIn ? collection(db, 'technicians') : null, signedIn ? `techs:${uid}` : 'techs:none');
  const customers = useLiveQuery<Customer>(staff ? collection(db, 'customers') : null, staff ? 'customers:all' : 'customers:none');
  const enquiries = useLiveQuery<Enquiry>(staff ? query(collection(db, 'enquiries'), orderBy('at', 'desc')) : null, staff ? 'enq:all' : 'enq:none');

  const value = useMemo<Store>(() => ({
    settings: { ...DEFAULT_SETTINGS, ...(settings.data ?? {}) },
    products: [...products.data].sort((a, b) => b.reviews - a.reviews),
    productsLoading: products.loading,
    me: me.data, meLoading: me.loading,
    jobs: jobs.data, orders: orders.data, messages: messages.data,
    technicians: [...technicians.data].sort((a, b) => a.name.localeCompare(b.name)),
    customers: [...customers.data].sort((a, b) => a.name.localeCompare(b.name)),
    enquiries: enquiries.data,
    loading: { jobs: jobs.loading, orders: orders.loading, messages: messages.loading, technicians: technicians.loading, customers: customers.loading },
  }), [settings.data, products, me, jobs, orders, messages, technicians, customers, enquiries]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore outside StoreProvider');
  return ctx;
}
