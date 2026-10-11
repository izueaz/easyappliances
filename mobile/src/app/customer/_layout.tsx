/** Customer area — only customers may enter. */
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../data/auth';
import { Loading } from '../../ui/kit';
import { colors } from '../../ui/theme';

export default function CustomerLayout() {
  const { user, role, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Redirect href="/sign-in" />;
  if (role !== 'customer') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />;
}
