/** "My sign-in" — the signed-in user changes their own email / password after re-entering their current password (port of web ChangeLogin). */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { errorText, useAuth } from '../data/auth';
import { Banner, Body, Button, Card, Field, H1, Screen } from '../ui/kit';

const validEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());
const EMPTY = { current: '', email: '', password: '', confirm: '' };

export default function Account() {
  const { user, changeLogin } = useAuth();
  const [d, setD] = useState(EMPTY);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: '/account' } }} />;

  const submit = async () => {
    setError(''); setDone('');
    const newEmail = d.email.trim();
    if (!newEmail && !d.password) return setError('Enter a new email, a new password, or both.');
    if (newEmail && !validEmail(newEmail)) return setError('Enter a valid new email address.');
    if (d.password && d.password.length < 8) return setError('Use at least 8 characters for the new password.');
    if (d.password !== d.confirm) return setError('The new passwords don’t match.');
    if (!d.current) return setError('Enter your current password to confirm it’s you.');
    setBusy(true);
    try {
      const r = await changeLogin({ currentPassword: d.current, newEmail: newEmail || undefined, newPassword: d.password || undefined });
      const parts = [r.passwordChanged && 'Your password has been changed.',
        r.emailLinkSentTo && `We’ve sent a confirmation link to ${r.emailLinkSentTo}. Your sign-in email changes when you tap it; then sign in with the new address.`].filter(Boolean);
      setDone(parts.join(' ') || 'Nothing changed.');
      setD(EMPTY);
    } catch (x) {
      const code = (x as { code?: string }).code;
      setError(code === 'auth/invalid-credential' || code === 'auth/wrong-password' ? 'Your current password isn’t right.'
        : code === 'auth/requires-recent-login' ? 'For your security, sign out and in again, then retry.'
        : code === 'auth/email-already-in-use' ? 'Another account already uses that email.' : errorText(x));
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Button title="‹ Back" variant="outline" small onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
        <H1>My sign-in</H1>
        <Card>
          <Body muted>Signed in as {user.email}. Fill in only what you want to change.</Body>
          <Field label="New email" value={d.email} onChangeText={email => setD({ ...d, email })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label="New password" value={d.password} onChangeText={password => setD({ ...d, password })} secureTextEntry autoComplete="new-password" />
          <Field label="Repeat new password" value={d.confirm} onChangeText={confirm => setD({ ...d, confirm })} secureTextEntry autoComplete="new-password" />
          <Field label="Current password" value={d.current} onChangeText={current => setD({ ...d, current })} secureTextEntry autoComplete="current-password" />
          {error ? <Banner tone="bad">{error}</Banner> : null}
          {done ? <Banner tone="ok">{done}</Banner> : null}
          <Button title="Update sign-in details" busy={busy} onPress={() => void submit()} />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
