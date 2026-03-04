import { useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { Text, Button, useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { spacing, borderRadius } from '../../lib/constants/theme';

const { width } = Dimensions.get('window');

interface OnboardingStep {
  title: string;
  description: string;
  icon: string;
}

const STEPS: OnboardingStep[] = [
  {
    title: 'Create Your Signature',
    description:
      'Choose from professional templates and customize every detail — name, title, socials, headshot, and more.',
    icon: 'pencil-outline',
  },
  {
    title: 'Add Smart Banners',
    description:
      'Promote events, offers, and content with AI-generated banners that rotate and A/B test automatically.',
    icon: 'palette-outline',
  },
  {
    title: 'Track Performance',
    description:
      'See who opens your emails, which links get clicked, and how your signature drives engagement.',
    icon: 'chart-bar',
  },
  {
    title: 'Install Everywhere',
    description:
      'One-tap install to Gmail, Outlook, Apple Mail, and more. Share with your entire team in seconds.',
    icon: 'rocket-launch-outline',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [step, setStep] = useState(0);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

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
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.skipRow}>
        {!isLast && (
          <Button onPress={handleSkip} compact accessibilityLabel="Skip onboarding">
            Skip
          </Button>
        )}
      </View>

      <View
        style={styles.content}
        accessibilityLabel={`Step ${step + 1} of ${STEPS.length}: ${current.title}`}
      >
        <MaterialCommunityIcons
          name={current.icon as keyof typeof MaterialCommunityIcons.glyphMap}
          size={48}
          color={colors.primary}
          accessibilityElementsHidden
          style={styles.icon}
        />
        <Text variant="headlineMedium" style={[styles.title, { color: colors.onBackground }]}>
          {current.title}
        </Text>
        <Text variant="bodyLarge" style={[styles.description, { color: colors.onSurfaceVariant }]}>
          {current.description}
        </Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {STEPS.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: i === step ? colors.primary : colors.outline,
                },
              ]}
            />
          ))}
        </View>

        <Button mode="contained" onPress={handleNext} style={styles.nextBtn}>
          {isLast ? 'Get Started' : 'Next'}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
  },
  skipRow: {
    alignItems: 'flex-end',
    minHeight: 40,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  icon: {
    marginBottom: spacing.lg,
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  description: {
    textAlign: 'center',
    lineHeight: 24,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nextBtn: {
    width: width - spacing.lg * 2,
    borderRadius: borderRadius.sm,
  },
});
