/** Start screen: public home for guests, then send each signed-in person to their area by role. */
import { Redirect } from 'expo-router';
import { useAuth } from '../data/auth';
import { Loading } from '../ui/kit';
import PublicHome from '../screens/PublicHome';

export default function Index() {
  const { user, role, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user || !role) return <PublicHome />;
  if (role === 'technician') return <Redirect href="/tech" />;
  if (role === 'customer') return <Redirect href="/customer" />;
  return <Redirect href="/staff" />;
}
