/** Sign in — one form for every role; the account's role decides where it lands. */
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { errorText, useAuth } from '../data/auth';
import { USE_EMULATOR } from '../lib/env';
import { Banner, Body, Button, Card, Field, H1, Screen, Wordmark } from '../ui/kit';
import { colors, font } from '../ui/theme';

const validEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());
const safeNext = (n?: string) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '');
const DEMO: [string, string][] = [['Technician · James', 'james@easyappliances.test'], ['Customer · Sarah', 'sarah.m@example.com'], ['Office · Mere', 'mere@easyappliances.test']];

export default function SignIn() {
  const { user, role, signIn, resetPassword, blocked } = useAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const dest = safeNext(next);
  if (user && role && !busy) return <Redirect href="/" />;

  const go = async (em: string, pw: string) => {
    setError(''); setInfo('');
    if (!validEmail(em)) return setError('Enter the email address you signed up with.');
    if (!pw) return setError('Enter your password.');
    setBusy(true);
    try {
      const signedInRole = await signIn(em, pw);
      router.replace((signedInRole === 'customer' && dest ? dest : '/') as Href);
    }
    catch (e) { setError(errorText(e)); setBusy(false); }
  };
  const forgot = async () => {
    setError(''); setInfo('');
    if (!validEmail(email)) return setError('Enter your email address first, then tap “Forgot password”.');
    try { await resetPassword(email); setInfo(`Password reset email sent to ${email.trim()}.`); } catch (e) { setError(errorText(e)); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ paddingTop: 24, gap: 8 }}><Wordmark /></View>
        <H1>Sign in</H1>
        <Body muted>Technicians and customers sign in here with the same account they use on the website.</Body>
        <Card>
          <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          {(error || blocked) ? <Banner tone="bad">{error || blocked}</Banner> : null}
          {info ? <Banner tone="ok">{info}</Banner> : null}
          <Button title={busy ? 'Signing in…' : 'Sign in'} onPress={() => go(email, password)} busy={busy} />
          <Text onPress={forgot} accessibilityRole="link" style={{ fontFamily: font.semibold, color: colors.primary, textAlign: 'center', paddingVertical: 8 }}>Forgot password?</Text>
          <Text onPress={() => router.push({ pathname: '/sign-up', params: dest ? { next: dest } : {} })} accessibilityRole="link"
            style={{ fontFamily: font.regular, color: colors.ink2, textAlign: 'center', paddingBottom: 4 }}>
            New here? <Text style={{ fontFamily: font.semibold, color: colors.primary }}>Create an account</Text>
          </Text>
        </Card>
        {USE_EMULATOR && (
          <Card>
            <Body muted>Emulator demo accounts (password Passw0rd!):</Body>
            {DEMO.map(([label, em]) => <Button key={em} small variant="outline" title={label} onPress={() => { setEmail(em); setPassword('Passw0rd!'); void go(em, 'Passw0rd!'); }} />)}
          </Card>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
