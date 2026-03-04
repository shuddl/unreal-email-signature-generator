import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { PaperProvider } from 'react-native-paper';
import * as SplashScreen from 'expo-splash-screen';
import { appTheme } from '../lib/theme';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../lib/stores/auth';
import { ErrorBoundary } from '../lib/components/ErrorBoundary';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);
  const isLoading = useAuthStore((s) => s.isLoading);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return null;
  }

  return (
    <PaperProvider theme={appTheme}>
      <ErrorBoundary>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="editor" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="template" options={{ headerShown: false }} />
          <Stack.Screen name="signature" options={{ headerShown: false }} />
          <Stack.Screen name="banner" options={{ headerShown: false }} />
          <Stack.Screen name="dynamic" options={{ headerShown: false }} />
          <Stack.Screen name="setup" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="paywall" options={{ headerShown: false }} />
          <Stack.Screen name="automations" options={{ headerShown: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: false }} />
          <Stack.Screen name="integrations" options={{ headerShown: false }} />
          <Stack.Screen name="org" options={{ headerShown: false }} />
          <Stack.Screen name="campaign" options={{ headerShown: false }} />
          <Stack.Screen name="profile" options={{ headerShown: false }} />
          <Stack.Screen name="agent" options={{ headerShown: false }} />
          <Stack.Screen name="agent/index" options={{ headerShown: false }} />
          <Stack.Screen name="agent/dashboard" options={{ headerShown: true, title: 'Agent Dashboard' }} />
          <Stack.Screen name="agent/inbox" options={{ headerShown: true, title: 'Work Inbox' }} />
          <Stack.Screen name="agent/brief" options={{ headerShown: true, title: 'Daily Brief' }} />
          <Stack.Screen name="agent/signature-lab" options={{ headerShown: true, title: 'Signature Lab' }} />
          <Stack.Screen name="agent/profile" options={{ headerShown: true, title: 'Agent Profile' }} />
          <Stack.Screen name="agent/experiment-results" options={{ headerShown: false, title: 'Experiments' }} />
          <Stack.Screen name="index" />
        </Stack>
      </ErrorBoundary>
    </PaperProvider>
  );
}
