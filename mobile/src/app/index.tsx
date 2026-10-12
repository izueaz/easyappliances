/** Start screen: send each person to their area by role (same roles as the website). */
import { Redirect } from 'expo-router';
import { useAuth } from '../data/auth';
import { Loading } from '../ui/kit';

export default function Index() {
  const { user, role, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user || !role) return <Redirect href="/sign-in" />;
  if (role === 'technician') return <Redirect href="/tech" />;
  if (role === 'customer') return <Redirect href="/customer" />;
  return <Redirect href="/staff" />;
}
