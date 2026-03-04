import { useState, useCallback } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, ActivityIndicator, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function SetupScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const { isLoading, error, enrich } = useEnrichmentStore();

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleEnrich = useCallback(async () => {
    await enrich(email);
    const result = useEnrichmentStore.getState().result;
    if (result) {
      router.push('/setup/review');
    }
  }, [email, enrich, router]);

  const handleSkip = useCallback(() => {
    router.replace('/(tabs)/signatures');
  }, [router]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text variant="headlineMedium" style={styles.title}>
          Let&apos;s build your signature
        </Text>
        <Text
          variant="bodyLarge"
          style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
        >
          Enter your work email and we&apos;ll auto-populate your signature with your company&apos;s
          info.
        </Text>

        <TextInput
          label="Work Email"
          value={email}
          onChangeText={setEmail}
          mode="outlined"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          style={styles.input}
          disabled={isLoading}
        />

        {error && (
          <Text variant="bodySmall" style={[styles.error, { color: theme.colors.error }]}>
            {error}
          </Text>
        )}

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" />
            <Text variant="bodyMedium" style={styles.loadingText}>
              Looking up your company...
            </Text>
          </View>
        ) : (
          <Button
            mode="contained"
            onPress={handleEnrich}
            disabled={!isValidEmail}
            style={styles.button}
          >
            Let&apos;s Go
          </Button>
        )}

        <Button mode="text" onPress={handleSkip} style={styles.skipButton}>
          Skip — I&apos;ll set up manually
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: appTheme.colors.surface,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    marginBottom: spacing.md,
    backgroundColor: appTheme.colors.surface,
  },
  error: {
    marginBottom: spacing.sm,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: appTheme.colors.textSecondary,
  },
  button: {
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.xs,
  },
  skipButton: {
    marginTop: spacing.md,
  },
});
