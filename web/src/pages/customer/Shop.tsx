/* F09 Shop catalogue */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../data/store';
import { CATS } from '../../lib/domain';
import { money } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Crumb, Loading } from '../../ui/kit';
import { ProductCard } from './ProductCard';

export default function Shop() {
  const { products, productsLoading, settings } = useStore();
  const [f, setF] = useState({ cat: 'All', cond: 'all', q: '', sort: 'popular' });
  const published = products.filter(p => p.published);
  const list = published
    .filter(p => (f.cat === 'All' || p.category === f.cat) && (f.cond === 'all' || p.condition === f.cond)
      && (!f.q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(f.q.toLowerCase())))
    .sort((a, b) => (f.sort === 'low' ? a.price - b.price : f.sort === 'high' ? b.price - a.price : b.reviews - a.reviews));
  return (
    <>
      <section style={{ background: 'var(--secondary-light)' }}><div className="wrap between" style={{ paddingBlock: 36 }}>
        <div className="stack-sm" style={{ gap: 4 }}><Crumb><Link to="/">Home</Link> / Shop</Crumb><h1>Shop appliances</h1>
          <p className="muted">{published.length} products · Free delivery across Auckland on orders over {money(settings.freeDeliveryOver)}</p></div>
        <label className="row" style={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, padding: '0 14px', width: 'min(420px,100%)', gap: 10, flexWrap: 'nowrap' }}>
          <Icon name="search" size={18} className="muted" />
          <input className="in" style={{ border: 0, paddingInline: 0, boxShadow: 'none' }} placeholder="Search brand, model or category" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} aria-label="Search products" />
        </label>
      </div></section>
      <section className="wrap page stack" style={{ gap: 20 }}>
        <div className="between">
          <div className="row" style={{ gap: 8 }}>{['All', ...CATS].map(c => <button key={c} className={`chip ${f.cat === c ? 'on' : ''}`} aria-pressed={f.cat === c} onClick={() => setF({ ...f, cat: c })}>{c}</button>)}</div>
          <div className="row">
            <div className="seg" role="group" aria-label="Condition">{([['all', 'All'], ['new', 'New'], ['refurbished', 'Refurbished']] as const).map(([k, l]) =>
              <button key={k} className={f.cond === k ? 'on' : ''} aria-pressed={f.cond === k} onClick={() => setF({ ...f, cond: k })}>{l}</button>)}</div>
            <select className="in" style={{ width: 'auto' }} value={f.sort} onChange={e => setF({ ...f, sort: e.target.value })} aria-label="Sort products">
              <option value="popular">Most popular</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
          </div>
        </div>
        {productsLoading ? <Loading /> : list.length
          ? <div className="grid g3">{list.map(p => <ProductCard key={p.id} p={p} />)}</div>
          : <div className="card empty">No products match these filters. <button className="btn out sm" onClick={() => setF({ cat: 'All', cond: 'all', q: '', sort: 'popular' })}>Clear filters</button></div>}
      </section>
    </>
  );
}
