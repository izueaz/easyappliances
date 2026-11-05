/**
 * Office staff and admins run the business from the website's admin console, not the phone app.
 * The app can't pass its sign-in to the browser (that needs a server — Admin SDK custom tokens — which Spark doesn't
 * have), so the button opens the website's sign-in with the email filled in and lands on /admin afterwards.
 * Chrome then remembers the sign-in, so it's needed only once per phone.
 */
import * as Linking from 'expo-linking';
import { Redirect } from 'expo-router';
import { useAuth } from '../data/auth';
import { WEB_URL } from '../lib/env';
import { Banner, Body, Button, Card, H1, Screen, Small, Wordmark } from '../ui/kit';

export default function Staff() {
  const { user, role, name, signOut } = useAuth();
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: '/staff' } }} />;
  if (role === 'technician' || role === 'customer') return <Redirect href="/" />;
  const email = user.email ?? '';
  const open = () => Linking.openURL(`${WEB_URL}/signin?next=${encodeURIComponent('/admin')}${email ? `&email=${encodeURIComponent(email)}` : ''}`);

  return (
    <Screen>
      <Wordmark />
      <H1>Kia ora, {name.split(' ')[0]}</H1>
      <Card>
        <Body>Office staff and administrators use the admin console on the website: requests, scheduling, customers, shop and settings. It works on your phone’s browser too.</Body>
        <Button title="Open the admin console" onPress={() => void open()} />
        <Small>Opens in your browser. The first time, sign in there with the same email and password ({email || 'your work email'}) — your browser remembers you after that.</Small>
      </Card>
      <Banner>Tip: in Chrome, tap ⋮ › “Add to Home screen” on the admin console to open it like an app.</Banner>
      <Button title="Sign out of the app" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}
