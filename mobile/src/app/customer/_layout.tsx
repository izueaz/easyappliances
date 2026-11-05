/** Customer area — only customers may enter. Shared data listeners live in the root layout. */
import { Redirect, Stack, usePathname } from 'expo-router';
import { useAuth } from '../../data/auth';
import { Loading } from '../../ui/kit';
import { colors } from '../../ui/theme';

export default function CustomerLayout() {
  const { user, role, loading } = useAuth();
  const path = usePathname();
  if (loading) return <Loading />;
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: path } }} />;
  if (role !== 'customer') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />;
}
