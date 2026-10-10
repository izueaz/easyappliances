/** Shopping cart (this browser only). Prices are always re-read from Firestore at checkout. */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CartLine } from '../services';

interface CartApi {
  lines: CartLine[];
  count: number;
  add(productId: string, qty: number, max: number): boolean;
  setQty(productId: string, qty: number): void;
  clear(): void;
}
const CartCtx = createContext<CartApi | null>(null);
const KEY = 'ea.cart';

function load(): CartLine[] {
  try { const v = localStorage.getItem(KEY); return v ? (JSON.parse(v) as CartLine[]) : []; } catch { return []; }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private mode */ } }, [lines]);

  const api: CartApi = {
    lines,
    count: lines.reduce((a, l) => a + l.qty, 0),
    add(productId, qty, max) {
      const have = lines.find(l => l.productId === productId)?.qty ?? 0;
      if (have + qty > max) return false;
      setLines(ls => ls.some(l => l.productId === productId)
        ? ls.map(l => (l.productId === productId ? { ...l, qty: l.qty + qty } : l))
        : [...ls, { productId, qty }]);
      return true;
    },
    setQty(productId, qty) {
      setLines(ls => ls.map(l => (l.productId === productId ? { ...l, qty } : l)).filter(l => l.qty > 0));
    },
    clear() { setLines([]); },
  };
  return <CartCtx.Provider value={api}>{children}</CartCtx.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartCtx);
  if (!ctx) throw new Error('useCart outside CartProvider');
  return ctx;
}
