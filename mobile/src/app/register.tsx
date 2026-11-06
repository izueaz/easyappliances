/** Create a customer account — the same form and records as the website's Register page (F03). Staff and technicians get accounts from the office. */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Switch, Text, View } from 'react-native';
import { makePhone, validEmail } from '@core/contact';
import { errorText, useAuth } from '../data/auth';
import { Banner, Body, Button, Card, Field, H1, PhoneField, Row, Screen, Segmented, Small, Wordmark } from '../ui/kit';
import { colors, font } from '../ui/theme';

type Key = 'first' | 'last' | 'email' | 'phone' | 'address' | 'suburb' | 'password';
type Kind = 'residential' | 'commercial';

export default function Register() {
  const { user, register } = useAuth();
  const [d, setD] = useState({ first: '', last: '', email: '', phone: '', address: '', suburb: '', password: '' });
  const [type, setType] = useState<Kind>('residential');
  const [iso, setIso] = useState('NZ');
  const [terms, setTerms] = useState(true);
  const [sms, setSms] = useState(true);
  const [e, setE] = useState<Partial<Record<Key | 'terms' | 'form', string>>>({});
  const [busy, setBusy] = useState(false);
  if (user && !busy) return <Redirect href="/" />;

  const set = (k: Key) => (v: string) => setD(x => ({ ...x, [k]: v }));

  const submit = async () => {
    const err: typeof e = {};
    if (!d.first.trim()) err.first = 'Enter your first name';
    if (!d.last.trim()) err.last = 'Enter your last name';
    if (!validEmail(d.email)) err.email = 'Enter a valid email address';
    const ph = makePhone(iso, d.phone);
    if (ph.error) err.phone = ph.error;
    if (!d.address.trim()) err.address = 'Enter the address where appliances are serviced';
    if (d.password.length < 6) err.password = 'Use at least 6 characters';
    if (!terms) err.terms = 'Please accept the terms to continue';
    setE(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    try {
      await register({ email: d.email, password: d.password, name: `${d.first.trim()} ${d.last.trim()}`, phone: ph.phone ?? '',
        address: d.address, suburb: d.suburb, type, smsUpdates: sms });
      router.replace('/');
    } catch (x) { setE({ form: errorText(x) }); setBusy(false); }
  };

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <Row gap={1.5} style={{ flexWrap: 'nowrap', alignItems: 'center' }}>
      <View style={{ flex: 1 }}><Body>{label}</Body></View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label}
        trackColor={{ true: colors.accent, false: colors.extra }} thumbColor={value ? colors.primary : colors.card} />
    </Row>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ paddingTop: 24, gap: 8 }}><Wordmark /></View>
        <H1>Create your free account</H1>
        <Body muted>Book repairs, track your technician and shop appliances. Already have an account? Sign in below.</Body>
        <Card>
          <Segmented<Kind> value={type} options={[['residential', 'Residential'], ['commercial', 'Business']]} onChange={setType} />
          <Field label="First name" value={d.first} onChangeText={set('first')} autoComplete="given-name" error={e.first} />
          <Field label="Last name" value={d.last} onChangeText={set('last')} autoComplete="family-name" error={e.last} />
          <Field label="Email address" value={d.email} onChangeText={set('email')} autoCapitalize="none" autoComplete="email"
            keyboardType="email-address" placeholder="you@example.com" error={e.email} />
          <PhoneField iso={iso} number={d.phone} onChange={(c, n) => { setIso(c); set('phone')(n); }} error={e.phone} />
          <Field label="Service address" value={d.address} onChangeText={set('address')} autoComplete="street-address" error={e.address} />
          <Field label="Suburb" value={d.suburb} onChangeText={set('suburb')} />
          <Field label="Choose a password" value={d.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" error={e.password} />
          {toggle('I agree to the Terms of Service and Privacy Policy', terms, setTerms)}
          {e.terms ? <Small muted={false}>{e.terms}</Small> : null}
          {toggle('Send me job updates on my phone', sms, setSms)}
          {e.form ? <Banner tone="bad">{e.form}</Banner> : null}
          <Button title={busy ? 'Creating your account…' : 'Create account'} onPress={() => void submit()} busy={busy} />
          <Text onPress={() => router.replace('/sign-in')} accessibilityRole="link"
            style={{ fontFamily: font.semibold, color: colors.primary, textAlign: 'center', paddingVertical: 8 }}>Already have an account? Sign in</Text>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
