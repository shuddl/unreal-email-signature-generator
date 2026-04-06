import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Syne_700Bold,
  Syne_800ExtraBold,
} from '@expo-google-fonts/syne';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
} from '@expo-google-fonts/space-grotesk';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import '../global.css';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../lib/stores/auth';
import { ErrorBoundary } from '../lib/components/ErrorBoundary';
import { ConfigErrorScreen } from '../lib/components/ConfigErrorScreen';
import { getConfigError } from '../lib/constants/config';

SplashScreen.preventAutoHideAsync();

const configError = getConfigError();

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    Syne_800ExtraBold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceMono_400Regular,
  });

  useEffect(() => {
    if (configError) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, [setSession]);

  useEffect(() => {
    if (configError && fontsLoaded) {
      SplashScreen.hideAsync();
      return;
    }
    if (!isLoading && fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [isLoading, fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  if (configError) {
    return (
      <GestureHandlerRootView style={StyleSheet.absoluteFill}>
        <ConfigErrorScreen message={configError} />
      </GestureHandlerRootView>
    );
  }

  if (isLoading) {
    return null;
  }

  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <ErrorBoundary>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="editor" options={{ presentation: 'modal' }} />
        </Stack>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
