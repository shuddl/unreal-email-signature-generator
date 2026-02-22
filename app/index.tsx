import { Redirect } from 'expo-router';
import { useAuthStore } from '../lib/stores/auth';

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/signatures" />;
  }

  return <Redirect href="/(auth)/login" />;
}
