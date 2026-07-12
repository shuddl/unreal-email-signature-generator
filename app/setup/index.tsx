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
import { useSignatureStore } from '../../lib/stores/signatures';
import { Text, Button, Input, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

const TOTAL_STEPS = 2;

export default function SetupScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [manualSetupError, setManualSetupError] = useState<string | null>(null);
  const [isOpeningManualEditor, setIsOpeningManualEditor] = useState(false);
  const { isLoading, error, enrich, clear } = useEnrichmentStore();
  const createSignature = useSignatureStore((s) => s.createSignature);

  useEffect(() => {
    emitOnboardingEvent({ name: 'setup_start_view', method: 'enrichment' });
  }, []);

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleEnrich = useCallback(async () => {
    if (isLoading || isOpeningManualEditor) return;

    setManualSetupError(null);
    emitOnboardingEvent({ name: 'setup_start_submit', method: 'enrichment' });
    await enrich(email);
    const { result, error: enrichmentError } = useEnrichmentStore.getState();
    if (result) {
      if (enrichmentError) {
        emitOnboardingEvent({
          name: 'setup_start_failure',
          method: 'enrichment',
          errorCode: 'enrichment_failed',
        });
      } else {
        emitOnboardingEvent({ name: 'setup_start_success', method: 'enrichment' });
      }
      router.push('/setup/review');
      return;
    }
    emitOnboardingEvent({
      name: 'setup_start_failure',
      method: 'enrichment',
      errorCode: enrichmentError ? 'enrichment_failed' : 'unknown',
    });
  }, [email, enrich, isLoading, isOpeningManualEditor, router]);

  const handleOpenManualEditor = useCallback(async () => {
    if (isLoading || isOpeningManualEditor) return;

    emitOnboardingEvent({ name: 'setup_start_skip', method: 'manual' });
    setManualSetupError(null);
    setIsOpeningManualEditor(true);

    try {
      const id = await createSignature('My Signature');
      if (!id) {
        throw new Error('Failed to create signature');
      }

      clear();
      router.replace(`/editor/${id}`);
    } catch {
      setManualSetupError("We couldn't open the editor");
    } finally {
      setIsOpeningManualEditor(false);
    }
  }, [clear, createSignature, isLoading, isOpeningManualEditor, router]);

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
          <View style={styles.mainContent}>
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
                Enter your work email and we&apos;ll auto-populate your signature with your
                company&apos;s info.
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
                editable={!isLoading && !isOpeningManualEditor}
              />

              {error ? (
                <StatusBanner
                  variant="error"
                  eyebrow="Lookup issue"
                  title="Company lookup failed"
                  body="We couldn't pull company details from that address. Open the manual editor to keep moving, or retry with a different work email."
                />
              ) : null}

              {manualSetupError ? (
                <StatusBanner
                  variant="error"
                  eyebrow="Manual setup issue"
                  title="We couldn't open the editor"
                  body="Retry manual setup or use your work email so we can preload the signature for you."
                />
              ) : null}

              {!isLoading && !isValidEmail && email.length > 0 ? (
                <Text variant="caption" color={colors.fgSecondary}>
                  Enter a valid work email to continue.
                </Text>
              ) : null}
            </View>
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
                disabled={!isValidEmail || isOpeningManualEditor}
              />
            )}

            <View style={styles.skipWrap}>
              <Button
                label={isOpeningManualEditor ? 'OPENING EDITOR...' : 'OPEN MANUAL EDITOR'}
                mode={error || manualSetupError ? 'secondary' : 'ghost'}
                onPress={handleOpenManualEditor}
                disabled={isLoading || isOpeningManualEditor}
              />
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
    justifyContent: 'space-between',
  },
  mainContent: {
    gap: spacing.xl,
  },
  titleSection: {
    marginBottom: 0,
  },
  form: {
    gap: spacing.md,
  },
  footer: {
    gap: spacing.sm,
    paddingTop: spacing.xl,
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
