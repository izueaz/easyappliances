/**
 * Cart & checkout (port of web F11). This screen only previews the price: core's createPayment() re-prices the order
 * from Firestore, creates it with the next SO- number (rules re-check it) and returns the Stripe TEST Payment Link.
 */
import { sparkBackend } from '@core/spark';
import { money } from '@core/time';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { errorText, useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { productImg } from '../../data/domain';
import { openPayment } from '../../lib/pay';
import { makePhone, splitPhone } from '@core/contact';
import { Banner, Body, Button, Card, Field, H1, H2, Loading, PhoneField, Row, Screen, Small } from '../../ui/kit';
import { VerifyEmailCard } from '../../ui/VerifyEmail';
import { colors, font, radius, space } from '../../ui/theme';

type Option = 'standard' | 'express' | 'collect';
interface Form { name: string; iso: string; phone: string; address: string; suburb: string; postcode: string; option: Option; install: boolean }

export default function Checkout() {
  const { me, products, settings, cart } = useCustomer();
  const [d, setD] = useState<Form | null>(null);
  const [e, setE] = useState<{ name?: string; phone?: string; address?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/customer/shop'));
  const m = me.data;
  const { verified } = useAuth();
  const saved = splitPhone(m?.phone);
  const form: Form = d ?? { name: m?.name ?? '', iso: saved.iso, phone: saved.number, address: m?.address ?? '', suburb: m?.suburb ?? '', postcode: m?.postcode ?? '', option: 'standard', install: false };
  const set = (patch: Partial<Form>) => setD({ ...form, ...patch });

  if (products.loading || settings.loading) return <Loading />;
  const st = settings.data;
  const lines = cart.lines.map(l => ({ ...l, p: products.data.find(p => p.id === l.productId) })).filter(l => l.p);
  if (!lines.length || !st) return (
    <Screen>
      <Button title="‹ Back" variant="outline" small onPress={back} />
      <H1>Your cart is empty</H1>
      <Body muted>Browse new and certified refurbished appliances.</Body>
      <Button title="Go to the shop" onPress={() => router.replace('/customer/shop')} />
    </Screen>
  );

  const sub = lines.reduce((a, l) => a + l.qty * l.p!.price, 0);
  const del = form.option === 'express' ? st.expressDelivery : form.option === 'standard' && sub < st.freeDeliveryOver ? 29 : 0;
  const inst = form.install ? st.installationFee : 0;
  const total = sub + del + inst;
  const OPTIONS: [Option, string, string, string][] = [
    ['standard', 'Standard', '3–5 working days', sub >= st.freeDeliveryOver ? 'Free' : '$29'],
    ['express', 'Express', 'Next working day', money(st.expressDelivery)],
    ['collect', 'Click & collect', 'Penrose warehouse', 'Free'],
  ];

  const place = async () => {
    const err: typeof e = {};
    if (!form.name.trim()) err.name = 'Enter the name for delivery';
    const ph = makePhone(form.iso, form.phone);
    if (ph.error) err.phone = ph.error;
    if (form.option !== 'collect' && !form.address.trim()) err.address = 'Enter a delivery address';
    for (const l of lines) if (l.qty > l.p!.stock) err.form = `Only ${l.p!.stock} ${l.p!.name} left — update your cart.`;
    setE(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      const start = await sparkBackend.createPayment({
        kind: 'order', items: lines.map(l => ({ productId: l.productId, qty: l.qty })), deliveryOption: form.option, installation: form.install,
        address: `${form.address}, ${form.suburb} ${form.postcode}`.trim(),
      });
      if (start.type !== 'redirect' || !start.orderId) throw new Error('Card payments in the app need the Blaze plan.');
      cart.clear();
      router.replace({ pathname: '/customer/order/[id]', params: { id: start.orderId, pay: start.url } });
      await openPayment(start.url, { kind: 'order', id: start.orderId, ref: start.reference });
    } catch (x) { setE({ form: errorText(x) }); }
    finally { setBusy(false); }
  };

  return (
    <Screen>
      <Button title="‹ Back" variant="outline" small onPress={back} />
      <H1>Checkout</H1>

      <Card>
        <H2>Your cart</H2>
        {lines.map(l => {
          const img = productImg(l.p);
          return (
            <Row key={l.productId} gap={1.5} style={{ flexWrap: 'nowrap' }}>
              {img ? <Image source={{ uri: img }} style={s.thumb} /> : <View style={s.thumb} />}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.name} numberOfLines={2}>{l.p!.name}</Text>
                <Row style={{ flexWrap: 'nowrap' }}>
                  <Pressable style={s.step} onPress={() => cart.setQty(l.productId, l.qty - 1)} accessibilityRole="button" accessibilityLabel={`Decrease ${l.p!.name}`} hitSlop={6}><Text style={s.stepText}>−</Text></Pressable>
                  <Text style={s.qty}>{l.qty}</Text>
                  <Pressable style={s.step} onPress={() => { if (l.qty < l.p!.stock) cart.setQty(l.productId, l.qty + 1); else setE({ form: `Only ${l.p!.stock} in stock.` }); }}
                    accessibilityRole="button" accessibilityLabel={`Increase ${l.p!.name}`} hitSlop={6}><Text style={s.stepText}>+</Text></Pressable>
                </Row>
              </View>
              <Text style={s.name}>{money(l.qty * l.p!.price)}</Text>
            </Row>
          );
        })}
      </Card>

      <Card>
        <H2>Delivery details</H2>
        <Field label="Full name" value={form.name} onChangeText={name => set({ name })} autoComplete="name" error={e.name} />
        <PhoneField iso={form.iso} number={form.phone} onChange={(iso, phone) => set({ iso, phone })} error={e.phone} />
        <Small muted={false}>Delivery option</Small>
        {OPTIONS.map(([k, t, x, pr]) => (
          <Pressable key={k} onPress={() => set({ option: k })} accessibilityRole="radio" accessibilityState={{ checked: form.option === k }}
            style={[s.opt, form.option === k && s.optOn]}>
            <View style={{ flex: 1 }}><Text style={s.name}>{t}</Text><Small>{x}</Small></View>
            <Text style={s.name}>{pr}</Text>
          </Pressable>
        ))}
        {form.option !== 'collect' && <>
          <Field label="Delivery address" value={form.address} onChangeText={address => set({ address })} autoComplete="street-address" error={e.address} />
          <Row gap={1.5} style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Field label="Suburb" value={form.suburb} onChangeText={suburb => set({ suburb })} /></View>
            <View style={{ flex: 1 }}><Field label="Postcode" value={form.postcode} onChangeText={postcode => set({ postcode })} keyboardType="number-pad" autoComplete="postal-code" /></View>
          </Row>
        </>}
        <Row gap={1.5} style={[s.opt, { flexWrap: 'nowrap' }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>Installation & removal of old appliance · {money(st.installationFee)}</Text>
            <Small>Our technician connects, levels and tests your appliance</Small>
          </View>
          <Switch value={form.install} onValueChange={install => set({ install })} accessibilityLabel="Add professional installation"
            trackColor={{ true: colors.accent, false: colors.extra }} thumbColor={form.install ? colors.primary : colors.card} />
        </Row>
      </Card>

      <Card>
        <H2>Order summary</H2>
        <Row style={s.sum}><Body muted>Subtotal</Body><Body>{money(sub)}</Body></Row>
        <Row style={s.sum}><Body muted>Delivery</Body><Body>{del ? money(del) : 'Free'}</Body></Row>
        <Row style={s.sum}><Body muted>Installation</Body><Body>{inst ? money(inst) : '—'}</Body></Row>
        <Row style={s.sum}><H2>Total</H2><Text style={s.total}>{money(total)}</Text></Row>
        <Small>Includes GST of {money(total * 3 / 23)}</Small>
        <Banner>Test mode: you’ll pay on Stripe’s secure page with card 4242 4242 4242 4242, any future expiry and any CVC. No real money is taken. Our office confirms your payment, then packs your order.</Banner>
        {e.form ? <Banner tone="bad">{e.form}</Banner> : null}
        <VerifyEmailCard />
        <Button title={`Place order · ${money(total)}`} onPress={() => void place()} busy={busy} disabled={!m || !verified} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  thumb: { width: 64, height: 48, borderRadius: 8, backgroundColor: colors.extraLight },
  name: { fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  step: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.extra, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: font.semibold, fontSize: 18, color: colors.primary, lineHeight: 20 },
  qty: { minWidth: 24, textAlign: 'center', fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  opt: { flexDirection: 'row', alignItems: 'center', gap: space(1), borderWidth: 1, borderColor: colors.extra, borderRadius: radius.control, padding: space(1.5) },
  optOn: { borderColor: colors.primary, backgroundColor: colors.secondaryLight },
  sum: { justifyContent: 'space-between' },
  total: { fontFamily: font.bold, fontSize: 24, color: colors.ink },
});
