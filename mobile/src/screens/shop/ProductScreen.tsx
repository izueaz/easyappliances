/** Product detail (port of web F10): photo, price, stock, specs, quantity, add to cart / buy now. Public or customer. */
import { money } from '@core/time';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { productImg } from '../../data/domain';
import { Banner, Body, Button, Card, H1, H2, Loading, Pill, Row, Screen, Small } from '../../ui/kit';
import { colors, font, radius, space } from '../../ui/theme';

export default function ProductScreen({ area }: { area: 'public' | 'customer' }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, role } = useAuth();
  const { products, settings, cart } = useCustomer();
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const back = () => (router.canGoBack() ? router.back() : router.replace((area === 'customer' ? '/customer/shop' : '/shop') as Href));
  const cartHref = () => {
    if (user && role === 'customer') router.push('/customer/checkout');
    else router.push({ pathname: '/sign-in', params: { next: '/customer/checkout' } });
  };

  if (products.loading) return <Loading />;
  const p = products.data.find(x => x.id === id);
  if (!p) return <Screen><Banner tone="warn">This product isn’t available any more.</Banner><Button title="‹ Back to the shop" variant="outline" onPress={back} /></Screen>;
  const q = Math.min(qty, Math.max(1, p.stock));
  const img = productImg(p);

  const buy = (now: boolean) => {
    if (!cart.add(p.id, q, p.stock)) return setNote({ tone: 'warn', text: `Only ${p.stock} in stock — check your cart.` });
    setQty(1);
    if (now) {
      if (user && role === 'customer') router.push('/customer/checkout');
      else router.push({ pathname: '/sign-in', params: { next: '/customer/checkout' } });
    } else setNote({ tone: 'ok', text: `${q} × ${p.name} added to your cart.` });
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="‹ Shop" variant="outline" small onPress={back} />
        <Button title={`🛒 Cart${cart.count ? ` (${cart.count})` : ''}`} variant="secondary" small onPress={cartHref} />
      </Row>
      {area === 'public' && !user && (
        <Banner>You can add items to the cart now. Sign in or create an account at checkout to pay.</Banner>
      )}
      {img ? <Image source={{ uri: img }} style={st.img} resizeMode="cover" accessibilityLabel={p.name} /> : null}
      <Row>
        <Pill label={p.condition === 'new' ? 'New' : 'Certified refurbished'} tone={p.condition === 'new' ? 'info' : 'plain'} />
        {p.stock > 0 ? <Pill label={`In stock · ${p.stock} available`} tone="ok" /> : <Pill label="Sold out" tone="bad" />}
      </Row>
      <View style={{ gap: 4 }}>
        <Small>{p.brand} · {p.sku}</Small>
        <H1>{p.name}</H1>
        <Small>★ {p.rating} · {p.reviews} reviews</Small>
      </View>
      <Row style={{ alignItems: 'baseline' }}>
        <Text style={st.price}>{money(p.price)}</Text>
        {p.rrp > p.price && <><Text style={st.rrp}>{money(p.rrp)}</Text><Pill label={`Save ${money(p.rrp - p.price)}`} tone="ok" /></>}
      </Row>
      <Body muted>{p.description}</Body>

      {p.stock > 0 && <>
        <Row style={{ flexWrap: 'nowrap' }} gap={2}>
          <View style={st.stepper}>
            <Pressable onPress={() => setQty(Math.max(1, q - 1))} style={st.stepBtn} accessibilityRole="button" accessibilityLabel="Decrease quantity" hitSlop={4}><Text style={st.stepText}>−</Text></Pressable>
            <Text style={st.qty} accessibilityLiveRegion="polite">{q}</Text>
            <Pressable onPress={() => setQty(Math.min(p.stock, q + 1))} style={st.stepBtn} accessibilityRole="button" accessibilityLabel="Increase quantity" hitSlop={4}><Text style={st.stepText}>+</Text></Pressable>
          </View>
          <View style={{ flex: 1 }}><Button title="Add to cart" onPress={() => buy(false)} /></View>
        </Row>
        <Button title="Buy now" variant="secondary" onPress={() => buy(true)} />
      </>}
      {note && <Banner tone={note.tone}>{note.text}</Banner>}

      <Card>
        <Body>🚚  Free Auckland delivery on orders over {money(settings.data?.freeDeliveryOver ?? 0)} · 3–5 working days</Body>
        <Body>🔧  Professional installation: add for {money(settings.data?.installationFee ?? 0)} at checkout</Body>
        <Body>🛡️  Warranty: {p.specs?.Warranty || '2 years'}</Body>
      </Card>
      {Object.keys(p.specs || {}).length > 0 && (
        <Card>
          <H2>Specifications</H2>
          {Object.entries(p.specs).map(([k, v]) => (
            <Row key={k} style={st.spec}><Small>{k}</Small><Small muted={false}>{v}</Small></Row>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  img: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card, backgroundColor: colors.extraLight },
  price: { fontFamily: font.bold, fontSize: 32, color: colors.ink },
  rrp: { fontFamily: font.regular, fontSize: 16, color: colors.ink2, textDecorationLine: 'line-through' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.extra, borderRadius: radius.control, backgroundColor: colors.card },
  stepBtn: { width: 44, height: 46, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: font.semibold, fontSize: 22, color: colors.primary },
  qty: { minWidth: 28, textAlign: 'center', fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  spec: { justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.extraLight, paddingBottom: space(0.75) },
});
