/**
 * In-app alerts: a real-time listener on the signed-in customer's `messages`. Same code on both plans
 * (on Blaze the rows are written by functions/src/notify.ts; on Spark by core/spark/notify.ts).
 * Uses the existing index messages(customerId ASC, at DESC).
 */
import { collection, doc, limit, onSnapshot, orderBy, query, updateDoc, where, type Unsubscribe } from 'firebase/firestore';
import type { Message } from '../shared/types';
import { getDb } from './runtime';

export type Alert = Message & { id: string };

export function watchAlerts(customerId: string, onChange: (alerts: Alert[]) => void, max = 20): Unsubscribe {
  const q = query(collection(getDb(), 'messages'), where('customerId', '==', customerId), orderBy('at', 'desc'), limit(max));
  return onSnapshot(q, (snap) => {
    // One alert per event: each send is logged once per channel, so drop the extra channel copies.
    // Prefer the 'inapp' row (it carries the read flag).
    const rows = snap.docs.map(d => ({ id: d.id, ...(d.data() as Message) }));
    const key = (m: Message) => `${m.template}|${m.jobNo ?? ''}|${m.orderNo ?? ''}|${m.text}`;
    const byEvent = new Map<string, Alert>();
    for (const m of rows) {
      const seen = byEvent.get(key(m));
      if (!seen || (m.channel === 'inapp' && seen.channel !== 'inapp')) byEvent.set(key(m), m);
    }
    onChange([...byEvent.values()]);
  });
}

export const unreadCount = (alerts: Alert[]) => alerts.filter(a => a.channel === 'inapp' && a.read === false).length;

/** Only the `read` flag can be changed by the customer (firestore.rules). */
export const markAlertRead = (id: string) => updateDoc(doc(getDb(), 'messages', id), { read: true });
