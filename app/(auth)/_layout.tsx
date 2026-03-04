import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';
import { theme as appTheme } from '../../lib/constants/theme';

export default function AuthLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/signatures" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: appTheme.colors.background },
      }}
    />
  );
}
