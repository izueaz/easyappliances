/** Shop (port of web F09): published products, live stock and prices, search and filters. Public or customer. */
import { money } from '@core/time';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { CATS } from '../../data/domain';
import { Body, Button, Card, Chips, Field, H1, Loading, Row, Screen, Segmented, Small } from '../../ui/kit';
import ProductCard from './ProductCard';

type Cond = 'all' | 'new' | 'refurbished';

export default function ShopScreen({ area }: { area: 'public' | 'customer' }) {
  const { user, role } = useAuth();
  const { products, settings, cart } = useCustomer();
  const [cat, setCat] = useState('All');
  const [cond, setCond] = useState<Cond>('all');
  const [q, setQ] = useState('');
  const list = products.data
    .filter(p => (cat === 'All' || p.category === cat) && (cond === 'all' || p.condition === cond)
      && (!q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.reviews - a.reviews);
  const back = () => (router.canGoBack() ? router.back() : router.replace(area === 'customer' ? '/customer' : '/'));
  const cartHref = () => {
    if (user && role === 'customer') router.push('/customer/checkout');
    else router.push({ pathname: '/sign-in', params: { next: '/customer/checkout' } });
  };
  const productHref = (id: string) => (area === 'customer'
    ? router.push({ pathname: '/customer/shop/[id]', params: { id } })
    : router.push({ pathname: '/shop/[id]', params: { id } }));

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="‹ Home" variant="outline" small onPress={back} />
        <Button title={`🛒 Cart${cart.count ? ` (${cart.count})` : ''}`} variant="secondary" small onPress={cartHref} />
      </Row>
      {area === 'public' && !user && (
        <Card>
          <Body muted>Browse freely. Sign in or create an account when you’re ready to check out.</Body>
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Button title="Sign in" small onPress={() => router.push({ pathname: '/sign-in', params: { next: '/customer/checkout' } })} /></View>
            <View style={{ flex: 1 }}><Button title="Create account" variant="secondary" small onPress={() => router.push({ pathname: '/sign-up', params: { next: '/customer/checkout' } })} /></View>
          </Row>
        </Card>
      )}
      <View style={{ gap: 4 }}>
        <H1>Shop appliances</H1>
        <Body muted>{products.data.length} products{settings.data ? ` · free Auckland delivery on orders over ${money(settings.data.freeDeliveryOver)}` : ''}</Body>
      </View>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Brand, model or category" returnKeyType="search" autoCorrect={false} />
      <Chips value={cat} options={['All', ...CATS].map(c => [c, c] as [string, string])} onChange={setCat} />
      <Segmented<Cond> value={cond} options={[['all', 'All'], ['new', 'New'], ['refurbished', 'Refurbished']]} onChange={setCond} />

      {products.loading ? <Loading /> : products.error ? <Card><Body>Couldn’t load the shop. Check your connection and try again.</Body></Card>
        : list.length ? list.map(p => <ProductCard key={p.id} p={p} onPress={() => productHref(p.id)} />)
        : <Card><Body muted>No products match these filters.</Body>
            <Button title="Clear filters" variant="outline" small onPress={() => { setCat('All'); setCond('all'); setQ(''); }} /></Card>}
      <Small>Prices include GST. Stock is updated live.</Small>
    </Screen>
  );
}
