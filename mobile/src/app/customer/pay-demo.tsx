/**
 * Emulator-only stand-in for a Stripe Payment Link (the phone version of the website's /pay/demo).
 * Nothing is charged and nothing is written: on Spark the office confirms payments by hand, exactly as with real Stripe.
 */
import { money } from '@core/time';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { USE_EMULATOR } from '../../lib/env';
import { Banner, Body, Button, Card, Field, H1, Row, Screen } from '../../ui/kit';

export default function PayDemo() {
  const q = useLocalSearchParams<{ kind?: string; amount?: string; client_reference_id?: string; prefilled_email?: string }>();
  const [done, setDone] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/customer'));
  if (!USE_EMULATOR) return <Screen><Banner tone="bad">Not available.</Banner><Button title="‹ Back" variant="outline" onPress={back} /></Screen>;

  return (
    <Screen>
      <Button title="‹ Back" variant="outline" small onPress={back} />
      <Banner tone="warn">Local demo checkout — no Stripe test link is set (EXPO_PUBLIC_STRIPE_LINK_{q.kind === 'shop' ? 'SHOP' : 'REPAIR'}). With the real link the customer pays on Stripe’s own page.</Banner>
      <H1>Pay Easy Appliances</H1>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Body muted>Reference</Body><Body>{q.client_reference_id ?? '—'}</Body></Row>
        <Row style={{ justifyContent: 'space-between' }}><Body muted>Amount</Body><Body>{money(Number(q.amount ?? 0))}</Body></Row>
        <Row style={{ justifyContent: 'space-between' }}><Body muted>Email</Body><Body>{q.prefilled_email ?? '—'}</Body></Row>
        <Field label="Card number (test)" value="4242 4242 4242 4242" editable={false} />
      </Card>
      {done ? (
        <View style={{ gap: 16 }}>
          <Banner tone="ok">Thanks — payment sent. Our office confirms it (usually within one business day) and you’ll get a notification.</Banner>
          <Button title={q.kind === 'shop' ? 'Back to my order' : 'Back to my job'} onPress={back} />
        </View>
      ) : <Button title={`Pay ${money(Number(q.amount ?? 0))} (test)`} onPress={() => setDone(true)} />}
    </Screen>
  );
}
