/**
 * Back in the app after paying on Stripe (opened by easyappliances://payment-complete — see lib/pay.ts and the
 * website's /payment-complete). On Spark nothing tells Firestore about the payment; the office confirms it.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { markPaymentLanded } from '../lib/pay';
import { Banner, Body, Button, H1, Screen, Small } from '../ui/kit';
import { colors, font } from '../ui/theme';

export default function PaymentComplete() {
  const q = useLocalSearchParams<{ kind?: string; id?: string; ref?: string }>();
  useEffect(() => { markPaymentLanded(); }, []);
  const id = q.id && /^[A-Za-z0-9]{1,40}$/.test(q.id) ? q.id : '';
  const isOrder = q.kind === 'order';
  const back = () => id
    ? router.replace(isOrder ? { pathname: '/customer/order/[id]', params: { id } } : { pathname: '/customer/job/[id]', params: { id } })
    : router.replace('/');

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 24 }}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.ok, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 40, fontFamily: font.bold }} accessibilityElementsHidden>✓</Text>
        </View>
        <H1>Thanks — payment sent</H1>
        {q.ref ? <Small>{q.kind === 'deposit' ? 'Deposit for' : isOrder ? 'Order' : 'Job'} {q.ref}</Small> : null}
      </View>
      <Body muted>Stripe has your payment. Our office confirms it in your account, usually within one business day, and you’ll get a notification when it’s done.</Body>
      <Banner>Test mode — no real money was taken.</Banner>
      <Button title={id ? (isOrder ? 'Back to my order' : 'Back to my job') : 'Home'} onPress={back} />
    </Screen>
  );
}
