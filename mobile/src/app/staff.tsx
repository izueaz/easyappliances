/** Office staff and admins run the business from the website's admin console, not the phone app. */
import * as Linking from 'expo-linking';
import { Redirect } from 'expo-router';
import { useAuth } from '../data/auth';
import { WEB_URL } from '../lib/env';
import { Body, Button, Card, H1, Screen, Wordmark } from '../ui/kit';

export default function Staff() {
  const { user, role, name, signOut } = useAuth();
  if (!user) return <Redirect href="/sign-in" />;
  if (role === 'technician' || role === 'customer') return <Redirect href="/" />;
  return (
    <Screen>
      <Wordmark />
      <H1>Kia ora, {name.split(' ')[0]}</H1>
      <Card>
        <Body>Office staff and administrators use the admin console on the website: requests, scheduling, customers, shop and settings.</Body>
        <Button title="Open the admin console" onPress={() => Linking.openURL(`${WEB_URL}/admin`)} />
      </Card>
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}
