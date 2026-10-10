/* B09 Products & inventory */
import { useState } from 'react';
import { addDoc, collection, doc, updateDoc } from 'firebase/firestore';
import type { Product } from '@shared/types';
import type { WithId } from '../../data/hooks';
import { db } from '../../lib/firebase';
import { useStore } from '../../data/store';
import { BUNDLED_IMAGES, CATS, bg, productImg } from '../../lib/domain';
import { money } from '../../lib/format';
import { FieldError, PageHead, Toggle } from '../../ui/kit';
import { errorText, useToast } from '../../ui/toast';

interface Draft {
  id: string | null; name: string; brand: string; sku: string; category: string; condition: 'new' | 'refurbished';
  price: string; rrp: string; stock: string; published: boolean; description: string; imageKey: string; imageUrl: string; specs: string;
}
const toDraft = (p: WithId<Product>): Draft => ({
  id: p.id, name: p.name, brand: p.brand, sku: p.sku, category: p.category, condition: p.condition, price: String(p.price), rrp: String(p.rrp),
  stock: String(p.stock), published: p.published, description: p.description ?? '', imageKey: p.imageKey ?? '', imageUrl: p.imageUrl ?? '',
  specs: Object.entries(p.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n'),
});
const blank = (): Draft => ({ id: null, name: '', brand: '', sku: '', category: CATS[0], condition: 'new', price: '', rrp: '', stock: '0', published: false, description: '', imageKey: BUNDLED_IMAGES[0], imageUrl: '', specs: 'Warranty: 2 years' });

export default function Products() {
  const { products } = useStore();
  const toast = useToast();
  const [d, setD] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = d ?? (products[0] ? toDraft(products[0]) : blank());
  const set = (patch: Partial<Draft>) => setD({ ...form, ...patch });
  const sel = products.find(p => p.id === form.id);

  const save = async () => {
    const price = parseFloat(form.price.replace(/[^0-9.]/g, '')), rrp = parseFloat(form.rrp.replace(/[^0-9.]/g, '')) || 0, stock = parseInt(form.stock, 10);
    if (!form.name.trim() || !(price > 0) || !(stock >= 0)) return setError('Enter a name, a price above $0 and a stock count.');
    if (form.imageUrl && !/^https:\/\//.test(form.imageUrl)) return setError('The image URL must start with https://');
    const specs = Object.fromEntries(form.specs.split('\n').map(l => l.split(':')).filter(p => p.length >= 2 && p[0].trim()).map(([k, ...v]) => [k.trim(), v.join(':').trim()]));
    const data = { name: form.name.trim(), brand: form.brand.trim(), sku: form.sku.trim(), category: form.category, condition: form.condition, price, rrp: Math.max(rrp, price),
      stock, published: form.published, description: form.description.trim(), imageKey: form.imageKey, imageUrl: form.imageUrl.trim(), specs };
    setError(''); setBusy(true);
    try {
      if (form.id) { await updateDoc(doc(db, 'products', form.id), data); toast('Product saved — shop updated'); setD(null); }
      else { const ref = await addDoc(collection(db, 'products'), { ...data, rating: 0, reviews: 0 } satisfies Product); toast('Product added'); setD({ ...form, id: ref.id }); }
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHead title="Products & inventory" sub={`${products.length} products · ${products.filter(p => p.stock < 3).length} low in stock · ${products.filter(p => !p.published).length} hidden`}
        actions={<button className="btn pri" onClick={() => { setError(''); setD(blank()); }}>+ New product</button>} />
      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr) 380px' }}>
        <div className="card pad0"><div className="tbl-wrap"><table className="t"><thead><tr><th>Product</th><th>Category</th><th>Condition</th><th>Price</th><th>Stock</th><th>Live</th></tr></thead><tbody>
          {products.map(p => (
            <tr key={p.id} className={`click ${form.id === p.id ? 'sel' : ''}`} onClick={() => { setError(''); setD(toDraft(p)); }}>
              <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><span className="photo" style={{ width: 52, flex: 'none', ...bg(productImg(p)) }} /><span><strong>{p.name}</strong><span className="sub">SKU {p.sku}</span></span></span></td>
              <td>{p.category}</td><td><span className={`pill ${p.condition === 'new' ? 'info' : ''}`}>{p.condition === 'new' ? 'New' : 'Refurbished'}</span></td>
              <td className="tnum">{money(p.price)}</td><td className="tnum">{p.stock}{p.stock < 3 && <> <span className="pill bad">Low</span></>}</td>
              <td><span className={`pill ${p.published ? 'ok' : ''}`}>{p.published ? 'Live' : 'Hidden'}</span></td>
            </tr>
          ))}
        </tbody></table></div></div>
        <form className="card stack panel" noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
          <div className="between"><h3>{form.id ? 'Edit product' : 'New product'}</h3>{sel && <span className={`pill ${sel.published ? 'ok' : ''}`}>{sel.published ? 'Published' : 'Hidden'}</span>}</div>
          <div className="photo" style={{ aspectRatio: '3/2', ...bg(productImg({ imageKey: form.imageKey, imageUrl: form.imageUrl })) }} />
          <label className="f" htmlFor="pe-name">Product name<input className="in" id="pe-name" value={form.name} onChange={e => set({ name: e.target.value })} /></label>
          <div className="grid g2" style={{ gap: 10 }}>
            <label className="f" htmlFor="pe-brand">Brand<input className="in" id="pe-brand" value={form.brand} onChange={e => set({ brand: e.target.value })} /></label>
            <label className="f" htmlFor="pe-sku">SKU<input className="in" id="pe-sku" value={form.sku} onChange={e => set({ sku: e.target.value })} /></label>
          </div>
          <label className="f" htmlFor="pe-cat">Category<select className="in" id="pe-cat" value={form.category} onChange={e => set({ category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select></label>
          <div className="grid g3" style={{ gap: 10 }}>
            <label className="f" htmlFor="pe-price">Price<input className="in" id="pe-price" inputMode="decimal" value={form.price} onChange={e => set({ price: e.target.value })} /></label>
            <label className="f" htmlFor="pe-rrp">RRP<input className="in" id="pe-rrp" inputMode="decimal" value={form.rrp} onChange={e => set({ rrp: e.target.value })} /></label>
            <label className="f" htmlFor="pe-stock">Stock<input className="in" id="pe-stock" inputMode="numeric" value={form.stock} onChange={e => set({ stock: e.target.value })} /></label>
          </div>
          <div className="seg" role="group" aria-label="Condition">{(['new', 'refurbished'] as const).map(k => <button key={k} type="button" className={form.condition === k ? 'on' : ''} aria-pressed={form.condition === k} onClick={() => set({ condition: k })}>{k === 'new' ? 'New' : 'Refurbished'}</button>)}</div>
          <label className="f" htmlFor="pe-desc">Description<textarea className="in" id="pe-desc" value={form.description} onChange={e => set({ description: e.target.value })} /></label>
          <label className="f" htmlFor="pe-specs">Specifications <span className="muted" style={{ fontWeight: 400 }}>(one “Name: value” per line)</span><textarea className="in" id="pe-specs" value={form.specs} onChange={e => set({ specs: e.target.value })} /></label>
          <label className="f" htmlFor="pe-img">Image<select className="in" id="pe-img" value={form.imageKey} onChange={e => set({ imageKey: e.target.value })}>{BUNDLED_IMAGES.map(k => <option key={k} value={k}>{k.replace('prod-', '').replace('-', ' ')}</option>)}</select></label>
          <label className="f" htmlFor="pe-url">Image URL <span className="muted" style={{ fontWeight: 400 }}>(optional, https — overrides the image above)</span><input className="in" id="pe-url" value={form.imageUrl} onChange={e => set({ imageUrl: e.target.value })} placeholder="https://res.cloudinary.com/…" /></label>
          <div className="between"><span><strong className="small">Show in online shop</strong><span className="sub">Visible on the web & mobile storefront</span></span><Toggle on={form.published} label="Published" onChange={v => set({ published: v })} /></div>
          <FieldError msg={error} />
          <div className="row" style={{ flexWrap: 'nowrap' }}><button type="button" className="btn out" style={{ flex: 1 }} onClick={() => { setError(''); setD(null); }}>Cancel</button>
            <button className="btn pri" style={{ flex: 1 }} type="submit" disabled={busy}>{busy ? 'Saving…' : form.id ? 'Save product' : 'Add product'}</button></div>
        </form>
      </div>
    </>
  );
}
