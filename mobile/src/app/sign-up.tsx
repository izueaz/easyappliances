/** Create a customer account — the same fields and rules as the website's register page. */
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Switch, Text, View } from 'react-native';
import { makePhone, validEmail } from '@core/contact';
import { errorText, useAuth } from '../data/auth';
import { Banner, Body, Button, Card, Chips, Field, H1, PhoneField, Row, Screen, Small, Wordmark } from '../ui/kit';
import { colors, font } from '../ui/theme';

const safeNext = (n?: string) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '');
type Type = 'residential' | 'commercial';

export default function SignUp() {
  const { register } = useAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const dest = safeNext(next);
  const [d, setD] = useState({ type: 'residential' as Type, first: '', last: '', email: '', phone: '', address: '', suburb: '', password: '', terms: true, sms: true });
  const [e, setE] = useState<{ first?: string; last?: string; email?: string; phone?: string; address?: string; password?: string; terms?: string; form?: string }>({});
  const [iso, setIso] = useState('NZ');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const err: typeof e = {};
    if (!d.first.trim()) err.first = 'Enter your first name';
    if (!d.last.trim()) err.last = 'Enter your last name';
    if (!validEmail(d.email)) err.email = 'Enter a valid email address';
    const ph = makePhone(iso, d.phone);
    if (ph.error) err.phone = ph.error;
    if (!d.address.trim()) err.address = 'Enter the address where appliances are serviced';
    if (d.password.length < 6) err.password = 'Use at least 6 characters';
    if (!d.terms) err.terms = 'Please accept the terms to continue';
    setE(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      const name = `${d.first.trim()} ${d.last.trim()}`;
      await register({ email: d.email, password: d.password, name, phone: ph.phone ?? '', address: d.address, suburb: d.suburb, type: d.type, smsUpdates: d.sms });
      router.replace((dest || '/customer') as Href);
    } catch (x) {
      setE({ form: errorText(x) });
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ paddingTop: 24, gap: 8 }}><Wordmark /></View>
        <H1>Create your free account</H1>
        <Body muted>Already have one? <Text onPress={() => router.replace({ pathname: '/sign-in', params: dest ? { next: dest } : {} })} style={{ fontFamily: font.semibold, color: colors.primary }}>Sign in</Text></Body>

        <Card>
          <Chips<Type> value={d.type} options={[['residential', 'Residential'], ['commercial', 'Commercial / business']]} onChange={type => setD({ ...d, type })} />
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Field label="First name" value={d.first} onChangeText={first => setD({ ...d, first })} autoComplete="given-name" error={e.first} /></View>
            <View style={{ flex: 1 }}><Field label="Last name" value={d.last} onChangeText={last => setD({ ...d, last })} autoComplete="family-name" error={e.last} /></View>
          </Row>
          <Field label="Email address" value={d.email} onChangeText={email => setD({ ...d, email })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={e.email} />
          <PhoneField iso={iso} number={d.phone} onChange={(c, n) => { setIso(c); setD({ ...d, phone: n }); }} error={e.phone} />
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 2 }}><Field label="Service address" value={d.address} onChangeText={address => setD({ ...d, address })} autoComplete="street-address" error={e.address} /></View>
            <View style={{ flex: 1 }}><Field label="Suburb" value={d.suburb} onChangeText={suburb => setD({ ...d, suburb })} /></View>
          </Row>
          <Field label="Choose a password" value={d.password} onChangeText={password => setD({ ...d, password })} secureTextEntry autoComplete="new-password" error={e.password} />
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Body>I agree to the Terms of Service and Privacy Policy</Body></View>
            <Switch value={d.terms} onValueChange={terms => setD({ ...d, terms })} trackColor={{ true: colors.primary, false: colors.extra }} thumbColor="#FFFFFF" accessibilityLabel="I agree to the Terms of Service and Privacy Policy" />
          </Row>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Body>Send me job updates on my phone</Body><Small>Mobile app alerts and SMS when available</Small></View>
            <Switch value={d.sms} onValueChange={sms => setD({ ...d, sms })} trackColor={{ true: colors.primary, false: colors.extra }} thumbColor="#FFFFFF" accessibilityLabel="Send me job updates on my phone" />
          </Row>
          {e.terms ? <Banner tone="bad">{e.terms}</Banner> : null}
          {e.form ? <Banner tone="bad">{e.form}</Banner> : null}
          <Button title={busy ? 'Creating your account…' : 'Create account'} onPress={() => void submit()} busy={busy} />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
