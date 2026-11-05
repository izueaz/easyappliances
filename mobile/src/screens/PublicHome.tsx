/** Public home — browse products and learn about repairs before signing in. */
import { money } from '@core/time';
import { router, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useCustomer } from '../data/customer';
import { Body, Button, Card, H1, H2, Loading, Pill, Row, Screen, Small, Wordmark } from '../ui/kit';
import { colors, font } from '../ui/theme';
import ProductCard from './shop/ProductCard';

const SHOP = '/shop' as Href;
const FIX: [string, string, string][] = [
  ['🧺', 'Washing machines', 'Leaks, drainage, spin & error codes'],
  ['❄️', 'Fridges & freezers', 'Cooling, ice build-up, seals'],
  ['🔥', 'Ovens & cooktops', 'Elements, thermostats, ignition'],
  ['💧', 'Dishwashers', 'Cleaning, pumps, door latches'],
  ['📡', 'Microwaves', 'Power, turntable, door switches'],
];
const HOW: [string, string][] = [
  ['1', 'Log your fault — describe the problem and add photos of the appliance or model label.'],
  ['2', 'Pick 3 visit times — choose your preferred slots and we confirm the best match.'],
  ['3', 'Get instant updates — assignment, appointment and parts updates in the app and by email.'],
  ['4', 'Track & pay securely — follow your job live and pay online after the repair.'],
];

export default function PublicHome() {
  const { products, settings } = useCustomer();
  const feat = [...products.data].sort((a, b) => b.reviews - a.reviews).slice(0, 4);
  const callOut = settings.data?.callOutFee ?? 89;
  const signIn = (next?: string) => router.push({ pathname: '/sign-in', params: next ? { next } : {} });
  const signUp = (next?: string) => router.push({ pathname: '/sign-up', params: next ? { next } : {} });

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Wordmark size={20} />
        <Row gap={1}>
          <Button title="Sign in" variant="outline" small onPress={() => signIn()} />
          <Button title="Create account" variant="secondary" small onPress={() => signUp()} />
        </Row>
      </Row>

      <View style={{ gap: 10, paddingTop: 8 }}>
        <Pill label="Auckland’s appliance repair specialists" tone="info" />
        <H1>Appliance repairs, booked in minutes — not days.</H1>
        <Body muted>Log a fault 24/7 with photos, choose three preferred visit times and track your technician in real time. No more waiting days for an email reply.</Body>
      </View>
      <Button title="Book a repair" onPress={() => signIn('/customer/book')} />
      <Button title="Shop appliances" variant="secondary" onPress={() => router.push(SHOP)} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Stat value="24/7" label="online booking" />
        <Stat value="< 2 min" label="to log a fault" />
        <Stat value="4.9 ★" label="customer rating" />
      </Row>

      <H2>What we fix</H2>
      <Card>
        {FIX.map(([icon, title, desc]) => (
          <Row key={title} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Text style={st.fixIcon}>{icon}</Text>
            <View style={{ flex: 1 }}><Body>{title}</Body><Small>{desc}</Small></View>
          </Row>
        ))}
      </Card>

      <H2>How it works</H2>
      <Card>
        {HOW.map(([n, text]) => (
          <Row key={n} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <View style={st.step}><Text style={st.stepText}>{n}</Text></View>
            <View style={{ flex: 1 }}><Body>{text}</Body></View>
          </Row>
        ))}
      </Card>

      <Row style={{ justifyContent: 'space-between' }}>
        <H2>Shop appliances</H2>
        <Button title="View all" variant="outline" small onPress={() => router.push(SHOP)} />
      </Row>
      {products.loading ? <Loading />
        : feat.length ? feat.map(p => <ProductCard key={p.id} p={p} onPress={() => router.push({ pathname: '/shop/[id]', params: { id: p.id } })} />)
        : <Card><Body muted>No products are published yet. Check back soon.</Body></Card>}

      <Card style={{ backgroundColor: colors.secondaryLight, borderColor: colors.secondary }}>
        <H2>Book a repair from {money(callOut)}</H2>
        <Body muted>Call-out and diagnosis is paid after the repair. Create a free account to choose a time and track progress.</Body>
        <Button title="Create a free account" onPress={() => signUp('/customer/book')} />
        <Button title="I already have an account" variant="secondary" onPress={() => signIn('/customer')} />
      </Card>

      <H2>Contact us</H2>
      <Card>
        <Body>📞  09 555 0123</Body>
        <Body>✉️  hello@easyappliances.co.nz</Body>
        <Small>Monday–Saturday, 8:00 am – 6:00 pm · Auckland-wide</Small>
      </Card>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={st.stat}>
      <Text style={st.statValue}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
  statLabel: { fontFamily: font.regular, fontSize: 12, color: colors.ink2, textAlign: 'center' },
  fixIcon: { fontSize: 24, width: 34 },
  step: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: font.bold, fontSize: 14, color: '#FFFFFF' },
});
