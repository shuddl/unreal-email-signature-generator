import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';

export default function SetupLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);

  // Wait for auth hydration to avoid redirect flicker on app boot.
  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="review" />
    </Stack>
  );
}
