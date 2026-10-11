/** Customer home — booking, tracking and payments arrive in Phase 4. */
import { router } from 'expo-router';
import { useAuth } from '../../data/auth';
import { Banner, Body, Button, Card, H1, Screen, Wordmark } from '../../ui/kit';

export default function CustomerHome() {
  const { name, user, signOut } = useAuth();
  return (
    <Screen>
      <Wordmark />
      <H1>Kia ora, {name.split(' ')[0]}</H1>
      <Card>
        <Body muted>Signed in as {user?.email}</Body>
        <Banner>Booking a repair, live tracking and payments arrive here in Phase 4.</Banner>
      </Card>
      <Button title="My sign-in (email & password)" variant="secondary" onPress={() => router.push('/account')} />
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}
