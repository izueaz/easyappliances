/** Real-time Firestore hooks. Every screen is live: changes made elsewhere appear without a refresh. */
import { useEffect, useState } from 'react';
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore';

export type WithId<T> = T & { id: string };

export interface Live<T> { data: T; loading: boolean; error: string | null }

/** Subscribe to a query. Pass null to subscribe to nothing (e.g. while signed out). `key` must change when the query changes. */
export function useLiveQuery<T>(q: Query | null, key: string): Live<Array<WithId<T>>> {
  const [state, setState] = useState<Live<Array<WithId<T>>>>({ data: [], loading: !!q, error: null });
  useEffect(() => {
    if (!q) { setState({ data: [], loading: false, error: null }); return; }
    setState(s => ({ ...s, loading: true }));
    return onSnapshot(q,
      snap => setState({ data: snap.docs.map(d => ({ ...(d.data() as T), id: d.id })), loading: false, error: null }),
      err => { console.error(`[firestore] ${key}`, err); setState({ data: [], loading: false, error: err.code }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

export function useLiveDoc<T>(ref: DocumentReference | null, key: string): Live<WithId<T> | null> {
  const [state, setState] = useState<Live<WithId<T> | null>>({ data: null, loading: !!ref, error: null });
  useEffect(() => {
    if (!ref) { setState({ data: null, loading: false, error: null }); return; }
    setState(s => ({ ...s, loading: true }));
    return onSnapshot(ref,
      snap => setState({ data: snap.exists() ? { ...(snap.data() as T), id: snap.id } : null, loading: false, error: null }),
      err => { console.error(`[firestore] ${key}`, err); setState({ data: null, loading: false, error: err.code }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
