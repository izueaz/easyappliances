/* F10 Product detail */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '../../data/cart';
import { useStore } from '../../data/store';
import { bg, productImg } from '../../lib/domain';
import { money } from '../../lib/format';
import { Icon, type IconName } from '../../ui/Icon';
import { Crumb, IBox, Loading, Stars } from '../../ui/kit';
import { useToast } from '../../ui/toast';
import { ProductCard } from './ProductCard';

export default function Product() {
  const { id } = useParams();
  const { products, productsLoading, settings } = useStore();
  const cart = useCart();
  const nav = useNavigate();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  if (productsLoading) return <section className="wrap page"><Loading /></section>;
  const p = products.find(x => x.id === id);
  if (!p) return <section className="wrap page"><div className="card empty">This product isn’t available. <Link to="/shop">Back to the shop</Link></div></section>;
  const q = Math.min(qty, Math.max(1, p.stock));
  const more = products.filter(x => x.published && x.id !== p.id).slice(0, 4);
  const buy = (now: boolean) => {
    if (!cart.add(p.id, q, p.stock)) return toast(`Only ${p.stock} in stock`, 'package');
    setQty(1);
    if (now) nav('/checkout'); else toast(`${p.name} added to cart`, 'cart');
  };
  const perks: Array<[IconName, string, string]> = [
    ['package', 'Free Auckland delivery', `On orders over ${money(settings.freeDeliveryOver)} · 3–5 working days`],
    ['wrench', 'Professional installation', `Add for ${money(settings.installationFee)} at checkout`], ['shield', 'Warranty', p.specs?.Warranty || '2 years'],
  ];
  return (
    <section className="wrap page stack" style={{ gap: 28 }}>
      <Crumb><Link to="/shop">Shop</Link> / {p.category} / {p.name}</Crumb>
      <div className="grid g2" style={{ gap: 48, alignItems: 'start' }}>
        <div className="photo" style={{ aspectRatio: '4/3', borderRadius: 20, backgroundColor: '#E9E8E4', ...bg(productImg(p)) }} role="img" aria-label={p.name} />
        <div className="stack" style={{ gap: 16 }}>
          <div className="row" style={{ gap: 8 }}><span className={`pill ${p.condition === 'new' ? 'info' : ''}`}>{p.condition === 'new' ? 'New' : 'Certified refurbished'}</span>
            {p.stock > 0 ? <span className="pill ok">In stock · {p.stock} available</span> : <span className="pill bad">Sold out</span>}</div>
          <span className="over">{p.brand} · {p.sku}</span><h1>{p.name}</h1>
          <span className="row muted" style={{ gap: 6 }}><Stars rating={p.rating} /> {p.rating} · {p.reviews} reviews</span>
          <div className="row" style={{ alignItems: 'baseline', gap: 12 }}><span style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-.02em' }}>{money(p.price)}</span>
            {p.rrp > p.price && <><s className="muted">{money(p.rrp)}</s><span className="pill ok">Save {money(p.rrp - p.price)}</span></>}</div>
          <p className="muted">{p.description}</p>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <div className="row" style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 4, gap: 4, flexWrap: 'nowrap' }}>
              <button className="icon-btn" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, q - 1))}><Icon name="minus" size={16} /></button>
              <strong className="tnum" style={{ minWidth: 20, textAlign: 'center' }} aria-live="polite">{q}</strong>
              <button className="icon-btn" aria-label="Increase quantity" onClick={() => setQty(Math.min(Math.max(1, p.stock), q + 1))}><Icon name="plus" size={16} /></button>
            </div>
            <button className="btn pri" style={{ flex: 1 }} disabled={p.stock < 1} onClick={() => buy(false)}>Add to cart</button>
            <button className="btn sec" disabled={p.stock < 1} onClick={() => buy(true)}>Buy now</button>
          </div>
          <div className="card flat stack-sm">{perks.map(([i, t, d]) => <div key={t} className="row" style={{ gap: 12, flexWrap: 'nowrap' }}><IBox icon={i} /><div><strong>{t}</strong><br /><span className="small muted">{d}</span></div></div>)}</div>
          {Object.keys(p.specs || {}).length > 0 && <div className="stack-sm"><h3>Specifications</h3>{Object.entries(p.specs).map(([k, v]) => (
            <div key={k} className="between" style={{ borderBottom: '1px solid var(--line-soft)', paddingBlock: 6 }}><span className="muted">{k}</span><strong>{v}</strong></div>))}</div>}
        </div>
      </div>
      {more.length > 0 && <div className="stack"><h2>You may also like</h2><div className="grid g4">{more.map(x => <ProductCard key={x.id} p={x} />)}</div></div>}
    </section>
  );
}
