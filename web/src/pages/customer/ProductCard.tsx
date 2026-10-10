import { useNavigate } from 'react-router-dom';
import type { Product } from '@shared/types';
import type { WithId } from '../../data/hooks';
import { useCart } from '../../data/cart';
import { bg, productImg } from '../../lib/domain';
import { money } from '../../lib/format';
import { Stars } from '../../ui/kit';
import { useToast } from '../../ui/toast';

export function ProductCard({ p }: { p: WithId<Product> }) {
  const nav = useNavigate();
  const cart = useCart();
  const toast = useToast();
  const open = () => nav(`/shop/${p.id}`);
  return (
    <article className="card prod" tabIndex={0} aria-label={p.name} onClick={open} onKeyDown={e => { if (e.key === 'Enter') open(); }} data-testid={`product-${p.id}`}>
      <div className="ph" style={bg(productImg(p))}>
        <span className={`tag pill ${p.condition === 'new' ? 'info' : ''}`} style={p.condition === 'new' ? undefined : { background: 'var(--primary)', color: '#fff' }}>
          {p.condition === 'new' ? 'New' : 'Refurbished'}
        </span>
      </div>
      <div className="bd">
        <span className="small muted">{p.category}</span>
        <strong>{p.name}</strong>
        <span className="row small muted" style={{ gap: 6 }}><Stars rating={p.rating} /> {p.rating} ({p.reviews})</span>
        <div className="between" style={{ marginTop: 'auto', paddingTop: 6 }}>
          <strong style={{ fontSize: 18 }}>{money(p.price)}</strong>
          {p.stock > 0
            ? <button className="btn sec sm" onClick={e => { e.stopPropagation(); if (cart.add(p.id, 1, p.stock)) toast(`${p.name} added to cart`, 'cart'); else toast('No more stock available for this item', 'package'); }}>Add to cart</button>
            : <span className="pill bad">Sold out</span>}
        </div>
      </div>
    </article>
  );
}
