import { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Appbar,
  Card,
  Text,
  Button,
  SegmentedButtons,
  TextInput,
  Chip,
  ActivityIndicator,
} from 'react-native-paper';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_TEMPLATES = [
  { value: 'founder', label: 'Founder', description: 'GTM + growth ops' },
  { value: 'coach', label: 'Coach', description: 'Warm, relationship-driven' },
  { value: 'agency', label: 'Agency', description: 'SDR + outbound ops' },
  { value: 'recruiter', label: 'Recruiter', description: 'Talent acquisition' },
] as const;

const TONE_BUTTONS = [
  { value: 'direct', label: 'Direct' },
  { value: 'warm', label: 'Warm' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'playful', label: 'Playful' },
  { value: 'premium', label: 'Premium' },
];

const AUTHORITY_BUTTONS = [
  { value: 'suggest', label: 'Suggest only' },
  { value: 'semi-auto', label: 'Semi-auto' },
  { value: 'auto', label: 'Full auto' },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentSetupScreen() {
  const { profile, isLoading, loadProfile, createDefaultProfile, saveProfile } =
    useAgentProfileStore();

  const [step, setStep] = useState(0);
  const [roleTemplate, setRoleTemplate] =
    useState<'founder' | 'coach' | 'agency' | 'recruiter'>('founder');
  const [tone, setTone] =
    useState<'direct' | 'warm' | 'minimal' | 'playful' | 'premium'>('direct');
  const [primaryOffer, setPrimaryOffer] = useState('');
  const [authorityLevel, setAuthorityLevel] =
    useState<'suggest' | 'semi-auto' | 'auto'>('suggest');
  const [hasChecked, setHasChecked] = useState(false);

  useEffect(() => {
    loadProfile().then(() => setHasChecked(true));
  }, []);

  // If profile already exists, skip wizard and go to dashboard
  useEffect(() => {
    if (hasChecked && profile) {
      router.replace({ pathname: '/agent/dashboard' } as any);
    }
  }, [hasChecked, profile]);

  if (!hasChecked || isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const handleFinish = async () => {
    await createDefaultProfile(roleTemplate);
    await saveProfile({ tone, primaryOffer: primaryOffer.trim() || null, authorityLevel });
    router.replace({ pathname: '/agent/dashboard' } as any);
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.Content title="Hire Your Agent" subtitle={`Step ${step + 1} of 4`} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Step 0: Role template */}
        {step === 0 && (
          <Card mode="outlined">
            <Card.Title
              title="Pick a role template"
              subtitle="Choose the mode that best fits your business"
            />
            <Card.Content style={styles.chipList}>
              {ROLE_TEMPLATES.map((t) => (
                <Chip
                  key={t.value}
                  selected={roleTemplate === t.value}
                  onPress={() => setRoleTemplate(t.value)}
                  style={styles.chip}
                  accessibilityLabel={`${t.label}: ${t.description}`}
                >
                  {t.label} — {t.description}
                </Chip>
              ))}
            </Card.Content>
            <Card.Actions>
              <Button mode="contained" onPress={() => setStep(1)}>
                Next
              </Button>
            </Card.Actions>
          </Card>
        )}

        {/* Step 1: Tone */}
        {step === 1 && (
          <Card mode="outlined">
            <Card.Title
              title="Choose your tone"
              subtitle="How should your agent communicate?"
            />
            <Card.Content>
              <SegmentedButtons
                value={tone}
                onValueChange={(v) => setTone(v as typeof tone)}
                buttons={TONE_BUTTONS.slice(0, 3)}
                style={styles.segmented}
              />
              <SegmentedButtons
                value={tone}
                onValueChange={(v) => setTone(v as typeof tone)}
                buttons={TONE_BUTTONS.slice(3)}
                style={styles.segmented}
              />
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(0)}>Back</Button>
              <Button mode="contained" onPress={() => setStep(2)}>
                Next
              </Button>
            </Card.Actions>
          </Card>
        )}

        {/* Step 2: Primary offer */}
        {step === 2 && (
          <Card mode="outlined">
            <Card.Title
              title="What's your primary offer?"
              subtitle="The main CTA your agent will promote in signatures"
            />
            <Card.Content>
              <TextInput
                label="e.g. Book a strategy call, Download the guide"
                value={primaryOffer}
                onChangeText={setPrimaryOffer}
                mode="outlined"
                accessibilityLabel="Primary offer CTA"
              />
              <Text variant="bodySmall" style={styles.hint}>
                Leave blank to skip for now — you can add this later.
              </Text>
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(1)}>Back</Button>
              <Button mode="contained" onPress={() => setStep(3)}>
                Next
              </Button>
            </Card.Actions>
          </Card>
        )}

        {/* Step 3: Authority level */}
        {step === 3 && (
          <Card mode="outlined">
            <Card.Title
              title="Authority level"
              subtitle="What can your agent do automatically?"
            />
            <Card.Content>
              <Text variant="bodyMedium" style={styles.authorityDescription}>
                <Text style={styles.bold}>Suggest only</Text> — agent proposes, you approve
                everything.{'\n\n'}
                <Text style={styles.bold}>Semi-auto</Text> — agent runs low-risk tasks
                automatically.{'\n\n'}
                <Text style={styles.bold}>Full auto</Text> — agent handles operations end-to-end.
              </Text>
              <SegmentedButtons
                value={authorityLevel}
                onValueChange={(v) => setAuthorityLevel(v as typeof authorityLevel)}
                buttons={AUTHORITY_BUTTONS}
                style={styles.segmented}
              />
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(2)}>Back</Button>
              <Button mode="contained" loading={isLoading} onPress={handleFinish}>
                Hire Agent
              </Button>
            </Card.Actions>
          </Card>
        )}

        {/* Progress dots */}
        <View style={styles.dots}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[styles.dot, i === step && styles.dotActive]}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, gap: spacing.md },
  chipList: { gap: spacing.sm },
  chip: { marginBottom: spacing.xs },
  segmented: { marginTop: spacing.sm },
  hint: { color: '#64748B', marginTop: spacing.sm },
  authorityDescription: { color: '#475569', marginBottom: spacing.md, lineHeight: 22 },
  bold: { fontWeight: '700' },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: '#CBD5E1',
  },
  dotActive: { backgroundColor: '#2563EB' },
});
