/** The in-progress service request (F05 → F06). Photos stay as File objects until submit. */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { NotifyPrefs, Slot } from '@shared/types';

export interface DraftPhoto { file: File; preview: string }
export interface BookingDraft {
  appliance: string; brand: string; model: string; year: string; fault: string;
  photos: DraftPhoto[]; slots: Slot[]; notify: NotifyPrefs;
}
const blank = (notify?: NotifyPrefs): BookingDraft => ({
  appliance: 'Washing machine', brand: '', model: '', year: '', fault: '', photos: [], slots: [],
  notify: notify ?? { push: true, sms: true, email: true },
});

interface BookingApi {
  draft: BookingDraft;
  started: boolean;
  update(patch: Partial<BookingDraft>): void;
  reset(): void;
  ensurePrefs(prefs: NotifyPrefs): void;
}
const Ctx = createContext<BookingApi | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<BookingDraft>(blank());
  const [started, setStarted] = useState(false);
  const prefsSet = useRef(false);
  // Release photo previews when they are removed or the draft is reset.
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const now = draft.photos.map(p => p.preview);
    previews.current.filter(u => !now.includes(u)).forEach(u => URL.revokeObjectURL(u));
    previews.current = now;
  }, [draft.photos]);

  const api: BookingApi = {
    draft, started,
    update(patch) { setStarted(true); setDraft(d => ({ ...d, ...patch })); },
    reset() { prefsSet.current = false; setStarted(false); setDraft(blank()); },
    ensurePrefs(prefs) { if (!prefsSet.current && !started) { prefsSet.current = true; setDraft(d => ({ ...d, notify: { ...prefs } })); } },
  };
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useBooking(): BookingApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useBooking outside BookingProvider');
  return ctx;
}
