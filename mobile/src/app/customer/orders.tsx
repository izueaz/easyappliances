/** My orders (port of web /orders) — every shop order with its total, what has been paid and what is outstanding. */
import { orderMoney } from '@core/common';
import { money } from '@core/time';
import type { Order } from '@shared/types';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCustomer } from '../../data/customer';
import { FUL, fmtDT } from '../../data/domain';
import type { WithId } from '../../data/live';
import { Body, Button, Card, H1, Loading, Pill, Row, Screen, Small } from '../../ui/kit';
import { colors, font } from '../../ui/theme';

export default function MyOrders() {
  const { orders } = useCustomer();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/customer'));
  const due = orders.data.reduce((a, o) => a + orderMoney(o).outstanding, 0);

  return (
    <Screen>
      <Button title="‹ Home" variant="outline" small onPress={back} />
      <View style={{ gap: 4 }}>
        <H1>My orders</H1>
        <Body muted>{orders.data.length} order{orders.data.length === 1 ? '' : 's'}{due > 0 ? ` · ${money(due)} outstanding` : ''}</Body>
      </View>
      {orders.loading ? <Loading /> : orders.data.length ? orders.data.map(o => <OrderCard key={o.id} o={o} />)
        : <Card><Body muted>No orders yet.</Body><Button title="Shop appliances" onPress={() => router.push('/customer/shop')} /></Card>}
    </Screen>
  );
}

function OrderCard({ o }: { o: WithId<Order> }) {
  const m = orderMoney(o);
  const paid = o.payment.status === 'paid';
  return (
    <Pressable onPress={() => router.push({ pathname: '/customer/order/[id]', params: { id: o.id } })} accessibilityRole="button"
      accessibilityLabel={`Order ${o.orderNo}, total ${money(m.total)}, outstanding ${money(m.outstanding)}`} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Card>
        <Row style={st.between}>
          <Text style={st.no}>{o.orderNo}</Text>
          {paid ? <Pill label={FUL[o.fulfilment][0]} tone={FUL[o.fulfilment][1]} /> : <Pill label="Awaiting payment" tone="warn" />}
        </Row>
        <Small>{fmtDT(o.createdAt)} · {o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}</Small>
        <Row style={st.between}><Small>Delivery{m.installation > 0 ? ' + installation' : ''}</Small>
          <Small muted={false}>{m.delivery ? money(m.delivery) : 'Free'}{m.installation > 0 ? ` + ${money(m.installation)}` : ''}</Small></Row>
        <Row style={st.between}><Small>Total</Small><Text style={st.total}>{money(m.total)}</Text></Row>
        <Row style={st.between}><Small>Paid</Small><Small muted={false}>{money(m.paid)}</Small></Row>
        <Row style={st.between}><Small>Outstanding</Small><Pill label={money(m.outstanding)} tone={m.outstanding > 0 ? 'warn' : 'ok'} /></Row>
      </Card>
    </Pressable>
  );
}

const st = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  no: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  total: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
});
