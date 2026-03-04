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
  Snackbar,
} from 'react-native-paper';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import type { AgentProfile } from '../../lib/stores/agent-profile';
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
];

const TONE_BUTTONS_2 = [
  { value: 'playful', label: 'Playful' },
  { value: 'premium', label: 'Premium' },
];

const AUTHORITY_BUTTONS = [
  { value: 'suggest', label: 'Suggest only' },
  { value: 'semi-auto', label: 'Semi-auto' },
  { value: 'auto', label: 'Full auto' },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentProfileScreen() {
  const { profile, isLoading, error, loadProfile, saveProfile } = useAgentProfileStore();

  const [roleTemplate, setRoleTemplate] =
    useState<AgentProfile['roleTemplate']>('founder');
  const [tone, setTone] = useState<AgentProfile['tone']>('direct');
  const [primaryOffer, setPrimaryOffer] = useState('');
  const [authorityLevel, setAuthorityLevel] =
    useState<AgentProfile['authorityLevel']>('suggest');
  const [brandVoice, setBrandVoice] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  // Populate form once profile loads
  useEffect(() => {
    if (profile) {
      setRoleTemplate(profile.roleTemplate);
      setTone(profile.tone);
      setPrimaryOffer(profile.primaryOffer ?? '');
      setAuthorityLevel(profile.authorityLevel);
      setBrandVoice(profile.brandVoice ?? '');
    }
  }, [profile]);

  const handleSave = async () => {
    await saveProfile({
      roleTemplate,
      tone,
      primaryOffer: primaryOffer.trim() || null,
      authorityLevel,
      brandVoice: brandVoice.trim() || null,
    });
    setSaveSuccess(true);
  };

  if (isLoading && !profile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Agent Profile" subtitle="Edit your agent settings" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Role template */}
        <Card mode="outlined">
          <Card.Title title="Role template" />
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
        </Card>

        {/* Tone */}
        <Card mode="outlined">
          <Card.Title title="Tone" />
          <Card.Content>
            <SegmentedButtons
              value={tone}
              onValueChange={(v) => setTone(v as AgentProfile['tone'])}
              buttons={TONE_BUTTONS}
              style={styles.segmented}
            />
            <SegmentedButtons
              value={tone}
              onValueChange={(v) => setTone(v as AgentProfile['tone'])}
              buttons={TONE_BUTTONS_2}
              style={styles.segmented}
            />
          </Card.Content>
        </Card>

        {/* Primary offer */}
        <Card mode="outlined">
          <Card.Title title="Primary offer" />
          <Card.Content>
            <TextInput
              label="e.g. Book a strategy call, Download the guide"
              value={primaryOffer}
              onChangeText={setPrimaryOffer}
              mode="outlined"
              accessibilityLabel="Primary offer CTA"
            />
          </Card.Content>
        </Card>

        {/* Brand voice */}
        <Card mode="outlined">
          <Card.Title title="Brand voice" subtitle="Optional — describe how you sound" />
          <Card.Content>
            <TextInput
              label="e.g. Confident, data-driven, no fluff"
              value={brandVoice}
              onChangeText={setBrandVoice}
              mode="outlined"
              multiline
              numberOfLines={3}
              accessibilityLabel="Brand voice description"
            />
          </Card.Content>
        </Card>

        {/* Authority level */}
        <Card mode="outlined">
          <Card.Title
            title="Authority level"
            subtitle="What can your agent do automatically?"
          />
          <Card.Content>
            <SegmentedButtons
              value={authorityLevel}
              onValueChange={(v) => setAuthorityLevel(v as AgentProfile['authorityLevel'])}
              buttons={AUTHORITY_BUTTONS}
              style={styles.segmented}
            />
            <Text variant="bodySmall" style={styles.hint}>
              {authorityLevel === 'suggest' && 'Agent proposes tasks. You approve everything.'}
              {authorityLevel === 'semi-auto' && 'Agent handles low-risk tasks automatically.'}
              {authorityLevel === 'auto' && 'Agent operates end-to-end with minimal interruption.'}
            </Text>
          </Card.Content>
        </Card>

        <Button
          mode="contained"
          loading={isLoading}
          onPress={handleSave}
          style={styles.saveButton}
          accessibilityLabel="Save agent profile changes"
        >
          Save Changes
        </Button>
      </ScrollView>

      <Snackbar
        visible={saveSuccess}
        onDismiss={() => setSaveSuccess(false)}
        duration={3000}
      >
        Profile saved successfully
      </Snackbar>

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  chipList: { gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  segmented: { marginTop: spacing.xs },
  hint: { color: '#64748B', marginTop: spacing.sm },
  saveButton: {
    borderRadius: borderRadius.sm,
    marginTop: spacing.sm,
  },
});
