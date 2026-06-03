import { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAgentCampaignsStore } from '../../lib/stores/agent-campaigns';
import type { AgentCampaignChannel } from '../../lib/types/agent';
import { colors, spacing, radius, touchTarget, type } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

const STEPS = [
  { title: 'NAME & CHANNEL', subtitle: 'What are you launching?' },
  { title: 'VARIANT A', subtitle: 'Write your first message' },
  { title: 'VARIANT B', subtitle: 'Write an alternative (optional)' },
  { title: 'AUDIENCE', subtitle: 'Who should see this?' },
  { title: 'SCHEDULE', subtitle: 'When should this run?' },
  { title: 'GOALS', subtitle: 'Define success metrics' },
] as const;

const CHANNELS: { value: AgentCampaignChannel; label: string }[] = [
  { value: 'email', label: 'Email' },
  { value: 'social_x', label: 'X / Twitter' },
  { value: 'social_linkedin', label: 'LinkedIn' },
];

export default function CampaignCreateScreen() {
  const router = useRouter();
  const { createCampaign, addVariant } = useAgentCampaignsStore();

  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [channel, setChannel] = useState<AgentCampaignChannel>('email');

  const [variantASubject, setVariantASubject] = useState('');
  const [variantABody, setVariantABody] = useState('');
  const [variantAHook, setVariantAHook] = useState('');

  const [variantBEnabled, setVariantBEnabled] = useState(false);
  const [variantBSubject, setVariantBSubject] = useState('');
  const [variantBBody, setVariantBBody] = useState('');
  const [variantBHook, setVariantBHook] = useState('');

  const [audience, setAudience] = useState('');
  const [schedule, setSchedule] = useState('');

  const [targetCtr, setTargetCtr] = useState('5');
  const [targetReplies, setTargetReplies] = useState('10');

  const currentStep = STEPS[step];

  const canAdvance = (): boolean => {
    switch (step) {
      case 0:
        return name.trim().length > 0;
      case 1:
        return variantABody.trim().length > 0;
      default:
        return true;
    }
  };

  const stepGuidance =
    !canAdvance() && step === 0
      ? 'Enter a campaign name to continue.'
      : !canAdvance() && step === 1
        ? 'Write variant A before continuing.'
        : null;

  const clearSubmitError = () => setSubmitError(null);

  const handleNext = () => {
    if (!canAdvance() || isLoading) {
      return;
    }

    clearSubmitError();

    if (step < STEPS.length - 1) {
      setStep((current) => current + 1);
      return;
    }

    void handleLaunch();
  };

  const handleBack = () => {
    if (isLoading) {
      return;
    }

    clearSubmitError();

    if (step > 0) {
      setStep((current) => current - 1);
      return;
    }

    goBackOrFallback(router, '/agent/campaign-console');
  };

  const handleLaunch = async () => {
    setIsLoading(true);
    clearSubmitError();

    try {
      const campaignId = await createCampaign({
        name: name.trim(),
        channel,
        goals: {
          target_ctr: parseFloat(targetCtr) / 100 || 0.05,
          target_replies: parseInt(targetReplies, 10) || 10,
        },
        audience: audience.trim() ? { description: audience.trim() } : {},
        schedule: schedule.trim() ? { description: schedule.trim() } : {},
      });

      await addVariant({
        campaignId,
        name: 'Variant A',
        subjectLine: variantASubject.trim() || undefined,
        bodyCopy: variantABody.trim(),
        hook: variantAHook.trim() || undefined,
        isControl: true,
        weight: variantBEnabled ? 50 : 100,
      });

      if (variantBEnabled && variantBBody.trim()) {
        await addVariant({
          campaignId,
          name: 'Variant B',
          subjectLine: variantBSubject.trim() || undefined,
          bodyCopy: variantBBody.trim(),
          hook: variantBHook.trim() || undefined,
          isControl: false,
          weight: 50,
        });
      }

      router.replace('/agent/campaign-console');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to create campaign');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backPressable}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel={step > 0 ? 'Go to previous step' : 'Cancel campaign creation'}
          accessibilityState={{ disabled: isLoading }}
          disabled={isLoading}
        >
          <Text style={styles.backBtn}>{step > 0 ? '← BACK' : '✕ CANCEL'}</Text>
        </TouchableOpacity>
        <Text style={styles.stepIndicator}>
          {step + 1} / {STEPS.length}
        </Text>
      </View>

      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.stepTitle}>{currentStep.title}</Text>
        <Text style={styles.stepSubtitle}>{currentStep.subtitle}</Text>

        {step === 0 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>CAMPAIGN NAME</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(value) => {
                clearSubmitError();
                setName(value);
              }}
              placeholder="e.g. Q2 Outbound Push"
              placeholderTextColor={colors.fgSecondary}
              autoFocus
              editable={!isLoading}
            />

            <Text style={[styles.label, styles.sectionSpacer]}>CHANNEL</Text>
            {CHANNELS.map((item) => (
              <TouchableOpacity
                key={item.value}
                style={[styles.option, channel === item.value && styles.optionSelected]}
                onPress={() => {
                  clearSubmitError();
                  setChannel(item.value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: channel === item.value, disabled: isLoading }}
                accessibilityLabel={item.label}
                disabled={isLoading}
              >
                <Text
                  style={[styles.optionText, channel === item.value && styles.optionTextSelected]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepContent}>
            {channel === 'email' && (
              <>
                <Text style={styles.label}>SUBJECT LINE</Text>
                <TextInput
                  style={styles.input}
                  value={variantASubject}
                  onChangeText={(value) => {
                    clearSubmitError();
                    setVariantASubject(value);
                  }}
                  placeholder="Email subject..."
                  placeholderTextColor={colors.fgSecondary}
                  editable={!isLoading}
                />
              </>
            )}
            <Text style={[styles.label, channel === 'email' ? styles.fieldSpacer : null]}>
              MESSAGE BODY
            </Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={variantABody}
              onChangeText={(value) => {
                clearSubmitError();
                setVariantABody(value);
              }}
              placeholder="Write your message..."
              placeholderTextColor={colors.fgSecondary}
              multiline
              numberOfLines={6}
              editable={!isLoading}
            />
            <Text style={[styles.label, styles.fieldSpacer]}>HOOK (OPTIONAL)</Text>
            <TextInput
              style={styles.input}
              value={variantAHook}
              onChangeText={(value) => {
                clearSubmitError();
                setVariantAHook(value);
              }}
              placeholder="Opening line or value prop..."
              placeholderTextColor={colors.fgSecondary}
              editable={!isLoading}
            />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContent}>
            <TouchableOpacity
              style={[styles.option, variantBEnabled && styles.optionSelected]}
              onPress={() => {
                clearSubmitError();
                setVariantBEnabled((value) => !value);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: variantBEnabled, disabled: isLoading }}
              accessibilityLabel="Enable A/B test"
              disabled={isLoading}
            >
              <Text style={[styles.optionText, variantBEnabled && styles.optionTextSelected]}>
                {variantBEnabled ? '✓ A/B TEST ENABLED' : 'ENABLE A/B TEST'}
              </Text>
            </TouchableOpacity>

            {variantBEnabled && (
              <>
                {channel === 'email' && (
                  <>
                    <Text style={[styles.label, styles.sectionSpacer]}>SUBJECT LINE</Text>
                    <TextInput
                      style={styles.input}
                      value={variantBSubject}
                      onChangeText={(value) => {
                        clearSubmitError();
                        setVariantBSubject(value);
                      }}
                      placeholder="Alternative subject..."
                      placeholderTextColor={colors.fgSecondary}
                      editable={!isLoading}
                    />
                  </>
                )}
                <Text style={[styles.label, styles.fieldSpacer]}>MESSAGE BODY</Text>
                <TextInput
                  style={[styles.input, styles.inputMultiline]}
                  value={variantBBody}
                  onChangeText={(value) => {
                    clearSubmitError();
                    setVariantBBody(value);
                  }}
                  placeholder="Alternative message..."
                  placeholderTextColor={colors.fgSecondary}
                  multiline
                  numberOfLines={6}
                  editable={!isLoading}
                />
                <Text style={[styles.label, styles.fieldSpacer]}>HOOK (OPTIONAL)</Text>
                <TextInput
                  style={styles.input}
                  value={variantBHook}
                  onChangeText={(value) => {
                    clearSubmitError();
                    setVariantBHook(value);
                  }}
                  placeholder="Alternative hook..."
                  placeholderTextColor={colors.fgSecondary}
                  editable={!isLoading}
                />
              </>
            )}
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>AUDIENCE DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={audience}
              onChangeText={(value) => {
                clearSubmitError();
                setAudience(value);
              }}
              placeholder="e.g. Founders at Series A startups in SaaS..."
              placeholderTextColor={colors.fgSecondary}
              multiline
              numberOfLines={4}
              editable={!isLoading}
            />
          </View>
        )}

        {step === 4 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>SCHEDULE DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={schedule}
              onChangeText={(value) => {
                clearSubmitError();
                setSchedule(value);
              }}
              placeholder="e.g. Weekday mornings 9–11am EST, run for 2 weeks..."
              placeholderTextColor={colors.fgSecondary}
              multiline
              numberOfLines={4}
              editable={!isLoading}
            />
          </View>
        )}

        {step === 5 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>TARGET CTR (%)</Text>
            <TextInput
              style={styles.input}
              value={targetCtr}
              onChangeText={(value) => {
                clearSubmitError();
                setTargetCtr(value);
              }}
              placeholder="5"
              placeholderTextColor={colors.fgSecondary}
              keyboardType="decimal-pad"
              editable={!isLoading}
            />
            <Text style={[styles.label, styles.fieldSpacer]}>TARGET REPLIES</Text>
            <TextInput
              style={styles.input}
              value={targetReplies}
              onChangeText={(value) => {
                clearSubmitError();
                setTargetReplies(value);
              }}
              placeholder="10"
              placeholderTextColor={colors.fgSecondary}
              keyboardType="number-pad"
              editable={!isLoading}
            />
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {submitError ? (
          <View testID="agent-campaign-create-error" style={styles.errorCard}>
            <Text style={styles.errorTitle}>Campaign launch failed</Text>
            <Text style={styles.errorBody}>{submitError}</Text>
          </View>
        ) : stepGuidance ? (
          <Text style={styles.footerHint}>{stepGuidance}</Text>
        ) : null}

        <TouchableOpacity
          testID="agent-campaign-create-cta"
          style={[styles.ctaBtn, (!canAdvance() || isLoading) && styles.ctaBtnDisabled]}
          onPress={handleNext}
          disabled={!canAdvance() || isLoading}
          accessibilityRole="button"
          accessibilityLabel={
            step < STEPS.length - 1 ? 'Go to next campaign step' : 'Launch campaign'
          }
          accessibilityState={{ disabled: !canAdvance() || isLoading, busy: isLoading }}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.ctaBtnText}>
              {step < STEPS.length - 1 ? 'NEXT →' : 'LAUNCH CAMPAIGN'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl + spacing.md,
    paddingBottom: spacing.sm,
  },
  backPressable: {
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  backBtn: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  stepIndicator: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  progressBar: {
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  progressFill: {
    height: 2,
    backgroundColor: colors.fg,
  },
  body: { flex: 1 },
  bodyContent: { padding: spacing.lg },
  stepTitle: {
    ...type.headline,
    color: colors.fg,
    marginBottom: spacing.xs,
  },
  stepSubtitle: {
    ...type.body,
    color: colors.fgSecondary,
    marginBottom: spacing.lg + spacing.xs,
  },
  stepContent: { gap: spacing.xs },
  label: {
    ...type.caption,
    color: colors.fgSecondary,
    marginBottom: spacing.sm,
  },
  sectionSpacer: {
    marginTop: spacing.lg,
  },
  fieldSpacer: {
    marginTop: spacing.md,
  },
  input: {
    minHeight: touchTarget.min,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 4,
    color: colors.fg,
    ...type.body,
    marginBottom: spacing.xs,
  },
  inputMultiline: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  option: {
    minHeight: touchTarget.min,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 6,
    marginBottom: spacing.sm,
    justifyContent: 'center',
  },
  optionSelected: {
    borderColor: colors.fg,
    backgroundColor: colors.coralMuted,
  },
  optionText: {
    ...type.body,
    color: colors.fgSecondary,
    fontWeight: '500',
  },
  optionTextSelected: {
    color: colors.fg,
    fontWeight: '700',
  },
  footer: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerHint: {
    ...type.body,
    color: colors.fgSecondary,
    marginBottom: spacing.sm,
  },
  errorCard: {
    backgroundColor: colors.coralMuted,
    borderWidth: 1,
    borderColor: colors.coral,
    borderRadius: radius.none,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  errorTitle: {
    ...type.title,
    color: colors.fg,
    fontWeight: '700',
  },
  errorBody: {
    ...type.body,
    color: colors.fgSecondary,
  },
  ctaBtn: {
    minHeight: touchTarget.min,
    backgroundColor: colors.fg,
    borderRadius: radius.none,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnDisabled: {
    opacity: 0.35,
  },
  ctaBtnText: {
    ...type.title,
    color: colors.white,
    fontWeight: '700',
  },
});
