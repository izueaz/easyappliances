/**
 * Real-time Firestore hooks (port of web/src/data/hooks.ts) that also report sync state for patchy signal:
 * `offline` = the data came from the phone's cache because the server can't be reached,
 * `pending` = changes made on this phone are queued and not yet confirmed by the server.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { onSnapshot, type DocumentReference, type Query, type SnapshotMetadata } from 'firebase/firestore';

export type WithId<T> = T & { id: string };
export interface Live<T> { data: T; loading: boolean; error: string | null; offline: boolean; pending: boolean }

/** Each result remembers which subscription produced it, so a changed key reads as "loading" without an extra render. */
function useLive<T>(key: string | null, empty: T, subscribe: (set: (s: Live<T>) => void) => () => void): Live<T> {
  const [state, setState] = useState<Live<T> & { key: string | null }>({ data: empty, loading: false, error: null, offline: false, pending: false, key: null });
  useEffect(() => {
    if (!key) return;
    return subscribe(s => setState({ ...s, key }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return { data: empty, loading: false, error: null, offline: false, pending: false };
  if (state.key !== key) return { data: empty, loading: true, error: null, offline: false, pending: false };
  return state;
}

const meta = (m: SnapshotMetadata) => ({ loading: false, error: null, offline: m.fromCache, pending: m.hasPendingWrites });

/** Subscribe to a query. Pass null to subscribe to nothing. `key` must change when the query changes. */
export function useLiveQuery<T>(q: Query | null, key: string): Live<WithId<T>[]> {
  return useLive<WithId<T>[]>(q ? key : null, [], set => onSnapshot(q!, { includeMetadataChanges: true },
    snap => set({ data: snap.docs.map(d => ({ ...(d.data() as T), id: d.id })), ...meta(snap.metadata) }),
    err => { console.error(`[firestore] ${key}`, err); set({ data: [], loading: false, error: err.code, offline: false, pending: false }); }));
}

export function useLiveDoc<T>(ref: DocumentReference | null, key: string): Live<WithId<T> | null> {
  return useLive<WithId<T> | null>(ref ? key : null, null, set => onSnapshot(ref!, { includeMetadataChanges: true },
    snap => set({ data: snap.exists() ? { ...(snap.data() as T), id: snap.id } : null, ...meta(snap.metadata) }),
    err => { console.error(`[firestore] ${key}`, err); set({ data: null, loading: false, error: err.code, offline: false, pending: false }); }));
}

/**
 * Start a Firestore write without freezing the screen while offline: a queued write only resolves once the server
 * confirms it, so the button is released after `ms` and a later failure is still reported through `onError`.
 */
export function queueWrite(work: Promise<unknown>, onError: (e: unknown) => void, ms = 1500): Promise<void> {
  outstanding.add(work); emit();
  const settled = work.then(() => undefined, e => { onError(e); }).finally(() => { outstanding.delete(work); emit(); });
  return Promise.race([settled, new Promise<void>(r => setTimeout(r, ms))]);
}

/** Re-render every minute so relative times ("5 min ago") stay current while a screen is open. */
export function useMinuteTick(): void {
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 60000); return () => clearInterval(t); }, []);
}

/** App-wide count of this phone's writes that the server hasn't confirmed yet (any screen, any collection). */
const outstanding = new Set<Promise<unknown>>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
export function useQueuedWrites(): number {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => outstanding.size);
}
