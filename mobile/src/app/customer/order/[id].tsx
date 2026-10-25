/** Order confirmation / status (port of web Ordered) — live: payment and delivery updates from the office appear here. */
import { orderMoney } from '@core/common';
import { money } from '@core/time';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { errorText } from '../../../data/auth';
import { useCustomer } from '../../../data/customer';
import { FUL, fmtDT, imgUrl } from '../../../data/domain';
import { PAID_LATER, openPayment } from '../../../lib/pay';
import { Banner, Body, Button, Card, H1, Loading, Pill, Row, Screen, Small } from '../../../ui/kit';
import { colors, font } from '../../../ui/theme';

const DELIVERY: Record<string, string> = { standard: 'Standard delivery', express: 'Express delivery', collect: 'Click & collect' };

export default function OrderScreen() {
  const { id, pay } = useLocalSearchParams<{ id: string; pay?: string }>();
  const { orders } = useCustomer();
  const [note, setNote] = useState('');
  const home = () => router.replace('/customer');

  if (orders.loading) return <Loading />;
  const o = orders.data.find(x => x.id === id);
  if (!o) return <Screen><Banner tone="warn">Order not found.</Banner><Button title="‹ Home" variant="outline" onPress={home} /></Screen>;
  const paid = o.payment.status === 'paid';
  const m = orderMoney(o);   // same numbers as the website: total, paid, outstanding
  const [fLabel, fTone] = FUL[o.fulfilment];

  return (
    <Screen>
      <Button title="‹ Home" variant="outline" small onPress={home} />
      <View style={{ gap: 4 }}>
        <Small>Order {o.orderNo}</Small>
        <H1>{paid ? 'Order confirmed!' : 'Order placed — awaiting payment'}</H1>
        <Body muted>{paid ? 'Your payment has been received. You’ll get updates as your order is packed and delivered.'
          : 'If you’ve paid on Stripe, our office will confirm it shortly and start packing. If not, pay now or use the link we emailed you.'}</Body>
      </View>
      {!paid && pay ? <Button title={`Pay ${money(o.total)} now (test)`} onPress={() => void openPayment(pay, { kind: 'order', id: o.id, ref: o.orderNo }).then(r => r === 'closed' && setNote(PAID_LATER)).catch(x => setNote(errorText(x)))} /> : null}
      {note ? <Banner>{note}</Banner> : null}

      <Card>
        {o.items.map(i => {
          const img = imgUrl(i.imageKey);
          return (
            <Row key={i.productId} gap={1.5} style={{ flexWrap: 'nowrap' }}>
              {img ? <Image source={{ uri: img }} style={st.thumb} /> : <View style={st.thumb} />}
              <Text style={[st.text, { flex: 1 }]}>{i.name} × {i.qty}</Text>
              <Text style={st.text}>{money(i.price * i.qty)}</Text>
            </Row>
          );
        })}
        <Row style={st.between}><Body muted>Subtotal</Body><Body>{money(m.subtotal)}</Body></Row>
        <Row style={st.between}><Body muted>{DELIVERY[o.deliveryOption] ?? 'Delivery'}</Body><Body>{m.delivery ? money(m.delivery) : 'Free'}</Body></Row>
        {m.installation > 0 && <Row style={st.between}><Body muted>Installation</Body><Body>{money(m.installation)}</Body></Row>}
        <Row style={st.between}><Body>Total</Body><Text style={st.total}>{money(m.total)}</Text></Row>
        <Row style={st.between}><Body muted>Paid</Body><Text style={st.paid}>{money(m.paid)}</Text></Row>
        <Row style={st.between}><Body muted>Outstanding</Body><Pill label={money(m.outstanding)} tone={m.outstanding > 0 ? 'warn' : 'ok'} /></Row>
      </Card>
      <Card>
        <Row style={st.between}><Small>Placed</Small><Small muted={false}>{fmtDT(o.createdAt)}</Small></Row>
        <Row style={st.between}><Small>Payment</Small><Pill label={paid ? 'Paid' : 'Pending'} tone={paid ? 'ok' : 'warn'} /></Row>
        <Row style={st.between}><Small>Delivery status</Small><Pill label={fLabel} tone={fTone} /></Row>
        <Small>{o.deliveryOption === 'collect' ? 'Collect from' : 'Deliver to'}: {o.address}</Small>
      </Card>
      <Button title="All my orders" variant="secondary" onPress={() => router.replace('/customer/orders')} />
      <Button title="Keep shopping" variant="outline" onPress={() => router.replace('/customer/shop')} />
    </Screen>
  );
}

const st = StyleSheet.create({
  thumb: { width: 56, height: 42, borderRadius: 8, backgroundColor: colors.extraLight },
  text: { fontFamily: font.medium, fontSize: 15, color: colors.ink },
  between: { justifyContent: 'space-between' },
  total: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
  paid: { fontFamily: font.semibold, fontSize: 16, color: colors.okInk },
});
