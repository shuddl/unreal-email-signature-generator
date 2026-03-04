import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Text, Button } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

interface OnboardingStep {
  title: string;
  description: string;
}

const STEPS: OnboardingStep[] = [
  {
    title: 'CREATE YOUR SIGNATURE',
    description:
      'Choose from professional templates and customize every detail — name, title, socials, headshot, and more.',
  },
  {
    title: 'ADD SMART BANNERS',
    description:
      'Promote events, offers, and content with AI-generated banners that rotate and A/B test automatically.',
  },
  {
    title: 'TRACK PERFORMANCE',
    description:
      'See who opens your emails, which links get clicked, and how your signature drives engagement.',
  },
  {
    title: 'INSTALL EVERYWHERE',
    description:
      'One-tap install to Gmail, Outlook, Apple Mail, and more. Share with your entire team in seconds.',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const progress = (step + 1) / STEPS.length;

  function handleNext() {
    if (isLast) {
      router.replace('/' as any);
    } else {
      setStep(step + 1);
    }
  }

  function handleSkip() {
    router.replace('/' as any);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      {/* Step counter */}
      <View style={styles.counterRow}>
        <Text variant="caption" color={colors.fgSecondary}>
          {step + 1} / {STEPS.length}
        </Text>
      </View>

      {/* Main content */}
      <View
        style={styles.content}
        accessibilityLabel={`Step ${step + 1} of ${STEPS.length}: ${current.title}`}
      >
        <Text
          style={{
            fontFamily: 'Syne_700Bold',
            fontSize: 28,
            lineHeight: 32,
            letterSpacing: -0.5,
            color: colors.fg,
            marginBottom: spacing.md,
          }}
        >
          {current.title}
        </Text>
        <Text variant="body" color={colors.fgSecondary}>
          {current.description}
        </Text>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Button
          label={isLast ? 'GET STARTED' : 'CONTINUE'}
          mode="primary"
          onPress={handleNext}
        />
        {!isLast && (
          <View style={styles.skipWrap}>
            <Button label="SKIP" mode="ghost" onPress={handleSkip} />
          </View>
        )}
      </View>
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
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  skipWrap: {
    marginTop: spacing.xs,
  },
});
