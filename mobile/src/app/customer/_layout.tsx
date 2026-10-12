/** Customer area — only customers may enter. One set of live listeners (profile, jobs, alerts) serves every screen. */
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../data/auth';
import { CustomerProvider } from '../../data/customer';
import { Loading } from '../../ui/kit';
import { colors } from '../../ui/theme';

export default function CustomerLayout() {
  const { user, role, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Redirect href="/sign-in" />;
  if (role !== 'customer') return <Redirect href="/" />;
  return (
    <CustomerProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
    </CustomerProvider>
  );
}
