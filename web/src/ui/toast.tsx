import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type ToastFn = (msg: string, icon?: IconName) => void;
const ToastCtx = createContext<ToastFn>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Array<{ id: number; msg: string; icon: IconName }>>([]);
  const toast = useCallback<ToastFn>((msg, icon = 'check') => {
    const id = Date.now() + Math.random();
    setItems(xs => [...xs, { id, msg, icon }]);
    setTimeout(() => setItems(xs => xs.filter(x => x.id !== id)), 3600);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div id="toast" role="status" aria-live="polite">
        {items.map(t => <div key={t.id} className="tm"><Icon name={t.icon} size={18} />{t.msg}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);

/** Turn any thrown error into a message a person can act on. */
export function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return 'You don’t have permission to do that.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'That email and password don’t match an account.';
  if (code === 'auth/email-already-in-use') return 'An account with this email already exists — sign in instead.';
  if (code === 'auth/weak-password') return 'Choose a password with at least 6 characters.';
  if (code === 'auth/too-many-requests') return 'Too many attempts — wait a minute and try again.';
  if (code === 'unavailable' || code === 'auth/network-request-failed') return 'Can’t reach the server — check your connection and try again.';
  return e instanceof Error ? e.message : 'Something went wrong — please try again.';
}
