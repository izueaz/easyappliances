/** Shop (port of web F09): published products, live stock and prices, search and filters. */
import { money } from '@core/time';
import type { Product } from '@shared/types';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useCustomer } from '../../../data/customer';
import { CATS, productImg } from '../../../data/domain';
import type { WithId } from '../../../data/live';
import { Body, Button, Card, Chips, Field, H1, Loading, Pill, Row, Screen, Segmented, Small } from '../../../ui/kit';
import { colors, font, radius } from '../../../ui/theme';

type Cond = 'all' | 'new' | 'refurbished';

export default function Shop() {
  const { products, settings, cart } = useCustomer();
  const [cat, setCat] = useState('All');
  const [cond, setCond] = useState<Cond>('all');
  const [q, setQ] = useState('');
  const list = products.data
    .filter(p => (cat === 'All' || p.category === cat) && (cond === 'all' || p.condition === cond)
      && (!q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.reviews - a.reviews);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/customer'));

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="‹ Home" variant="outline" small onPress={back} />
        <Button title={`🛒 Cart${cart.count ? ` (${cart.count})` : ''}`} variant="secondary" small onPress={() => router.push('/customer/checkout')} />
      </Row>
      <View style={{ gap: 4 }}>
        <H1>Shop appliances</H1>
        <Body muted>{products.data.length} products{settings.data ? ` · free Auckland delivery on orders over ${money(settings.data.freeDeliveryOver)}` : ''}</Body>
      </View>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Brand, model or category" returnKeyType="search" autoCorrect={false} />
      <Chips value={cat} options={['All', ...CATS].map(c => [c, c] as [string, string])} onChange={setCat} />
      <Segmented<Cond> value={cond} options={[['all', 'All'], ['new', 'New'], ['refurbished', 'Refurbished']]} onChange={setCond} />

      {products.loading ? <Loading /> : products.error ? <Card><Body>Couldn’t load the shop. Check your connection and try again.</Body></Card>
        : list.length ? list.map(p => <ProductCard key={p.id} p={p} />)
        : <Card><Body muted>No products match these filters.</Body>
            <Button title="Clear filters" variant="outline" small onPress={() => { setCat('All'); setCond('all'); setQ(''); }} /></Card>}
    </Screen>
  );
}

function ProductCard({ p }: { p: WithId<Product> }) {
  const img = productImg(p);
  return (
    <Pressable onPress={() => router.push({ pathname: '/customer/shop/[id]', params: { id: p.id } })} accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${money(p.price)}${p.stock < 1 ? ', sold out' : ''}`} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Card>
        {img ? <Image source={{ uri: img }} style={st.img} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={st.img} />}
        <Row style={{ justifyContent: 'space-between' }}>
          <Pill label={p.condition === 'new' ? 'New' : 'Certified refurbished'} tone={p.condition === 'new' ? 'info' : 'plain'} />
          {p.stock < 1 ? <Pill label="Sold out" tone="bad" /> : p.stock <= 3 ? <Pill label={`Only ${p.stock} left`} tone="warn" /> : null}
        </Row>
        <Text style={st.name}>{p.name}</Text>
        <Small>{p.brand} · ★ {p.rating} ({p.reviews})</Small>
        <Row style={{ alignItems: 'baseline' }}>
          <Text style={st.price}>{money(p.price)}</Text>
          {p.rrp > p.price && <Text style={st.rrp}>{money(p.rrp)}</Text>}
        </Row>
      </Card>
    </Pressable>
  );
}

const st = StyleSheet.create({
  img: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.control, backgroundColor: colors.extraLight },
  name: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  price: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
  rrp: { fontFamily: font.regular, fontSize: 14, color: colors.ink2, textDecorationLine: 'line-through' },
});
