import { useState, useCallback, useEffect } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { Text, Button, Input } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

const TOTAL_STEPS = 2;

export default function SetupScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const { isLoading, error, enrich } = useEnrichmentStore();

  useEffect(() => {
    emitOnboardingEvent({ name: 'setup_start_view', method: 'enrichment' });
  }, []);

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleEnrich = useCallback(async () => {
    emitOnboardingEvent({ name: 'setup_start_submit', method: 'enrichment' });
    await enrich(email);
    const { result, error: enrichmentError } = useEnrichmentStore.getState();
    if (result) {
      emitOnboardingEvent({ name: 'setup_start_success', method: 'enrichment' });
      router.push('/setup/review');
      return;
    }
    emitOnboardingEvent({
      name: 'setup_start_failure',
      method: 'enrichment',
      errorCode: enrichmentError ? 'enrichment_failed' : 'unknown',
    });
  }, [email, enrich, router]);

  const handleSkip = useCallback(() => {
    emitOnboardingEvent({ name: 'setup_start_skip', method: 'manual' });
    router.replace('/(tabs)/signatures');
  }, [router]);

  // Step 1 of 2 — enter work email
  const currentStep = 1;
  const progress = currentStep / TOTAL_STEPS;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      {/* Step counter */}
      <View style={styles.counterRow}>
        <Text variant="caption" color={colors.fgSecondary}>
          {currentStep} / {TOTAL_STEPS}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Title */}
          <View style={styles.titleSection}>
            <Text
              style={{
                fontFamily: 'Syne_700Bold',
                fontSize: 28,
                lineHeight: 32,
                letterSpacing: -0.5,
                color: colors.fg,
                marginBottom: spacing.sm,
              }}
            >
              BUILD YOUR SIGNATURE
            </Text>
            <Text variant="body" color={colors.fgSecondary}>
              Enter your work email and we&apos;ll auto-populate your signature with your company&apos;s info.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <Input
              label="WORK EMAIL"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              editable={!isLoading}
            />

            {error ? (
              <Text variant="caption" style={styles.errorText}>
                Couldn&apos;t look up your company info. You can set it up manually.
              </Text>
            ) : null}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            {isLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.fg} />
                <Text variant="caption" color={colors.fgSecondary} style={styles.loadingText}>
                  LOOKING UP YOUR COMPANY...
                </Text>
              </View>
            ) : (
              <Button
                label="NEXT"
                mode="primary"
                onPress={handleEnrich}
                disabled={!isValidEmail}
              />
            )}

            {/* When enrichment fails, offer a clear path forward without re-trying */}
            {error ? (
              <View style={styles.skipWrap}>
                <Button label="CONTINUE ANYWAY" mode="secondary" onPress={handleSkip} />
              </View>
            ) : null}

            <View style={styles.skipWrap}>
              <Button label="SKIP — SET UP MANUALLY" mode="ghost" onPress={handleSkip} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  progressTrack: {
    height: 1.5,
    width: '100%',
    backgroundColor: colors.border,
  },
  progressFill: {
    height: 1.5,
    backgroundColor: colors.coral,
  },
  counterRow: {
    alignItems: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  kav: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  titleSection: {
    marginBottom: spacing.xl,
  },
  form: {
    gap: spacing.md,
  },
  errorText: {
    color: colors.coral,
  },
  footer: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  loadingText: {
    marginLeft: spacing.xs,
  },
  skipWrap: {},
});
