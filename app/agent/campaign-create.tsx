import { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAgentCampaignsStore } from '../../lib/stores/agent-campaigns';
import type { AgentCampaignChannel } from '../../lib/types/agent';

// ─── Colors ───────────────────────────────────────────────────────────────────

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  primary: '#7C3AED',
  primaryContainer: '#1E0A3C',
  error: '#FF4D6A',
  success: '#10B981',
} as const;

// ─── Step Config ──────────────────────────────────────────────────────────────

const STEPS = [
  { title: 'NAME & CHANNEL', subtitle: 'What are you launching?' },
  { title: 'VARIANT A', subtitle: 'Write your first message' },
  { title: 'VARIANT B', subtitle: 'Write an alternative (optional)' },
  { title: 'AUDIENCE', subtitle: 'Who should see this?' },
  { title: 'SCHEDULE', subtitle: 'When should this run?' },
  { title: 'GOALS', subtitle: 'Define success metrics' },
] as const;

const CHANNELS: Array<{ value: AgentCampaignChannel; label: string }> = [
  { value: 'email', label: 'Email' },
  { value: 'social_x', label: 'X / Twitter' },
  { value: 'social_linkedin', label: 'LinkedIn' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export default function CampaignCreateScreen() {
  const router = useRouter();
  const { createCampaign, addVariant } = useAgentCampaignsStore();

  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  // Step 0 — name + channel
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<AgentCampaignChannel>('email');

  // Step 1 — Variant A
  const [variantASubject, setVariantASubject] = useState('');
  const [variantABody, setVariantABody] = useState('');
  const [variantAHook, setVariantAHook] = useState('');

  // Step 2 — Variant B (optional)
  const [variantBEnabled, setVariantBEnabled] = useState(false);
  const [variantBSubject, setVariantBSubject] = useState('');
  const [variantBBody, setVariantBBody] = useState('');
  const [variantBHook, setVariantBHook] = useState('');

  // Step 3 — Audience
  const [audience, setAudience] = useState('');

  // Step 4 — Schedule
  const [schedule, setSchedule] = useState('');

  // Step 5 — Goals
  const [targetCtr, setTargetCtr] = useState('5');
  const [targetReplies, setTargetReplies] = useState('10');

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

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      handleLaunch();
    }
  };

  const handleLaunch = async () => {
    setIsLoading(true);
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

      // Add variant A (control)
      await addVariant({
        campaignId,
        name: 'Variant A',
        subjectLine: variantASubject.trim() || undefined,
        bodyCopy: variantABody.trim(),
        hook: variantAHook.trim() || undefined,
        isControl: true,
        weight: variantBEnabled ? 50 : 100,
      });

      // Add variant B if enabled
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

      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create campaign');
    } finally {
      setIsLoading(false);
    }
  };

  const currentStep = STEPS[step];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (step > 0 ? setStep((s) => s - 1) : router.back())}>
          <Text style={styles.backBtn}>{step > 0 ? '← BACK' : '✕ CANCEL'}</Text>
        </TouchableOpacity>
        <Text style={styles.stepIndicator}>
          {step + 1} / {STEPS.length}
        </Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${((step + 1) / STEPS.length) * 100}%` }]} />
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.stepTitle}>{currentStep.title}</Text>
        <Text style={styles.stepSubtitle}>{currentStep.subtitle}</Text>

        {/* Step 0 — Name + Channel */}
        {step === 0 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>CAMPAIGN NAME</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Q2 Outbound Push"
              placeholderTextColor={C.textMuted}
              autoFocus
            />

            <Text style={[styles.label, { marginTop: 24 }]}>CHANNEL</Text>
            {CHANNELS.map((ch) => (
              <TouchableOpacity
                key={ch.value}
                style={[styles.option, channel === ch.value && styles.optionSelected]}
                onPress={() => setChannel(ch.value)}
              >
                <Text style={[styles.optionText, channel === ch.value && styles.optionTextSelected]}>
                  {ch.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Step 1 — Variant A */}
        {step === 1 && (
          <View style={styles.stepContent}>
            {channel === 'email' && (
              <>
                <Text style={styles.label}>SUBJECT LINE</Text>
                <TextInput
                  style={styles.input}
                  value={variantASubject}
                  onChangeText={setVariantASubject}
                  placeholder="Email subject..."
                  placeholderTextColor={C.textMuted}
                />
              </>
            )}
            <Text style={[styles.label, channel === 'email' ? { marginTop: 16 } : {}]}>
              MESSAGE BODY
            </Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={variantABody}
              onChangeText={setVariantABody}
              placeholder="Write your message..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={6}
            />
            <Text style={[styles.label, { marginTop: 16 }]}>HOOK (OPTIONAL)</Text>
            <TextInput
              style={styles.input}
              value={variantAHook}
              onChangeText={setVariantAHook}
              placeholder="Opening line or value prop..."
              placeholderTextColor={C.textMuted}
            />
          </View>
        )}

        {/* Step 2 — Variant B */}
        {step === 2 && (
          <View style={styles.stepContent}>
            <TouchableOpacity
              style={[styles.option, variantBEnabled && styles.optionSelected]}
              onPress={() => setVariantBEnabled((v) => !v)}
            >
              <Text style={[styles.optionText, variantBEnabled && styles.optionTextSelected]}>
                {variantBEnabled ? '✓ A/B TEST ENABLED' : 'ENABLE A/B TEST'}
              </Text>
            </TouchableOpacity>

            {variantBEnabled && (
              <>
                {channel === 'email' && (
                  <>
                    <Text style={[styles.label, { marginTop: 20 }]}>SUBJECT LINE</Text>
                    <TextInput
                      style={styles.input}
                      value={variantBSubject}
                      onChangeText={setVariantBSubject}
                      placeholder="Alternative subject..."
                      placeholderTextColor={C.textMuted}
                    />
                  </>
                )}
                <Text style={[styles.label, { marginTop: 16 }]}>MESSAGE BODY</Text>
                <TextInput
                  style={[styles.input, styles.inputMultiline]}
                  value={variantBBody}
                  onChangeText={setVariantBBody}
                  placeholder="Alternative message..."
                  placeholderTextColor={C.textMuted}
                  multiline
                  numberOfLines={6}
                />
                <Text style={[styles.label, { marginTop: 16 }]}>HOOK (OPTIONAL)</Text>
                <TextInput
                  style={styles.input}
                  value={variantBHook}
                  onChangeText={setVariantBHook}
                  placeholder="Alternative hook..."
                  placeholderTextColor={C.textMuted}
                />
              </>
            )}
          </View>
        )}

        {/* Step 3 — Audience */}
        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>AUDIENCE DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={audience}
              onChangeText={setAudience}
              placeholder="e.g. Founders at Series A startups in SaaS..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={4}
            />
          </View>
        )}

        {/* Step 4 — Schedule */}
        {step === 4 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>SCHEDULE DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={schedule}
              onChangeText={setSchedule}
              placeholder="e.g. Weekday mornings 9–11am EST, run for 2 weeks..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={4}
            />
          </View>
        )}

        {/* Step 5 — Goals */}
        {step === 5 && (
          <View style={styles.stepContent}>
            <Text style={styles.label}>TARGET CTR (%)</Text>
            <TextInput
              style={styles.input}
              value={targetCtr}
              onChangeText={setTargetCtr}
              placeholder="5"
              placeholderTextColor={C.textMuted}
              keyboardType="decimal-pad"
            />
            <Text style={[styles.label, { marginTop: 16 }]}>TARGET REPLIES</Text>
            <TextInput
              style={styles.input}
              value={targetReplies}
              onChangeText={setTargetReplies}
              placeholder="10"
              placeholderTextColor={C.textMuted}
              keyboardType="number-pad"
            />
          </View>
        )}
      </ScrollView>

      {/* Footer CTA */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.ctaBtn, !canAdvance() && styles.ctaBtnDisabled]}
          onPress={handleNext}
          disabled={!canAdvance() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={C.text} />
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

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 12,
  },
  backBtn: { color: C.textMuted, fontSize: 13, letterSpacing: 1 },
  stepIndicator: { color: C.textMuted, fontSize: 13, letterSpacing: 1 },
  progressBar: { height: 2, backgroundColor: C.border, marginHorizontal: 20 },
  progressFill: { height: 2, backgroundColor: C.primary },
  body: { flex: 1 },
  bodyContent: { padding: 24 },
  stepTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: C.text,
    letterSpacing: 2,
    marginBottom: 6,
  },
  stepSubtitle: { fontSize: 14, color: C.textMuted, marginBottom: 28 },
  stepContent: { gap: 4 },
  label: { fontSize: 11, letterSpacing: 1.5, color: C.textMuted, marginBottom: 8 },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.text,
    fontSize: 15,
    marginBottom: 4,
  },
  inputMultiline: { minHeight: 120, textAlignVertical: 'top' },
  option: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 8,
  },
  optionSelected: { borderColor: C.primary, backgroundColor: C.primaryContainer },
  optionText: { color: C.textMuted, fontSize: 13, letterSpacing: 1 },
  optionTextSelected: { color: C.text },
  footer: {
    padding: 20,
    paddingBottom: 40,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  ctaBtn: {
    backgroundColor: C.primary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaBtnDisabled: { opacity: 0.4 },
  ctaBtnText: { color: C.text, fontSize: 14, fontWeight: '700', letterSpacing: 1.5 },
});
