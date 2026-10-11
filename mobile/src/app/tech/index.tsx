/** Technician home — the job list arrives in Phase 3. */
import { router } from 'expo-router';
import { useAuth } from '../../data/auth';
import { Banner, Body, Button, Card, H1, Screen, Wordmark } from '../../ui/kit';

export default function TechHome() {
  const { name, user, signOut } = useAuth();
  return (
    <Screen>
      <Wordmark />
      <H1>Kia ora, {name.split(' ')[0]}</H1>
      <Card>
        <Body muted>Signed in as {user?.email} · Technician</Body>
        <Banner>Your jobs, status updates, parts and notes arrive here in Phase 3.</Banner>
      </Card>
      <Button title="My sign-in (email & password)" variant="secondary" onPress={() => router.push('/account')} />
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}
