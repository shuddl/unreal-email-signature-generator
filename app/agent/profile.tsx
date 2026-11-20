import { useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import type { AgentProfile } from '../../lib/stores/agent-profile';
import { Text, ScreenHeader, Input, Button, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Constants ────────────────────────────────────────────────────────────────

const AUTHORITY_OPTIONS: {
  value: AgentProfile['authorityLevel'];
  label: string;
}[] = [
  { value: 'suggest', label: 'SUGGEST' },
  { value: 'semi-auto', label: 'SEMI-AUTO' },
  { value: 'auto', label: 'FULL AUTO' },
];

const TONE_OPTIONS: {
  value: AgentProfile['tone'];
  label: string;
}[] = [
  { value: 'direct', label: 'DIRECT' },
  { value: 'warm', label: 'WARM' },
  { value: 'minimal', label: 'MINIMAL' },
  { value: 'playful', label: 'PLAYFUL' },
  { value: 'premium', label: 'PREMIUM' },
];

// ─── Inline selector row ──────────────────────────────────────────────────────

function SelectorRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.selectorRow}>
      {options.map((opt, i) => (
        <Pressable
          key={opt.value}
          onPress={() => onChange(opt.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === opt.value }}
          accessibilityLabel={opt.label}
          style={styles.selectorItem}
        >
          <Text variant="caption" color={value === opt.value ? colors.coral : colors.fgSecondary}>
            {opt.label}
          </Text>
          {i < options.length - 1 && (
            <Text variant="caption" color={colors.border} style={styles.selectorSep}>
              {' ·'}
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text variant="caption" color={colors.coral}>
          {eyebrow}
        </Text>
      </View>
      <Text variant="headline" style={styles.routeStateTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>
        {body}
      </Text>
      <View style={styles.routeStateActionWrap}>
        <Button label={actionLabel} mode="primary" onPress={onAction} />
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentProfileScreen() {
  const { profile, isLoading, error, loadProfile, saveProfile } = useAgentProfileStore();

  const [agentName, setAgentName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [tone, setTone] = useState<AgentProfile['tone']>('direct');
  const [authorityLevel, setAuthorityLevel] = useState<AgentProfile['authorityLevel']>('suggest');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (profile) {
      setRoleTitle(profile.roleTitle ?? '');
      setTone(profile.tone);
      setAuthorityLevel(profile.authorityLevel);
      // Assumption: agentName maps to roleTitle — no separate name field in schema
      setAgentName(profile.roleTitle ?? '');
    }
  }, [profile]);

  const handleSave = async () => {
    await saveProfile({
      roleTitle: roleTitle.trim() || agentName.trim(),
      tone,
      authorityLevel,
    });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  if (isLoading && !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="AGENT PROFILE" showBack={true} fallbackHref="/agent" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && !profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="AGENT PROFILE" showBack={true} fallbackHref="/agent" />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Agent profile failed to load"
          body="We could not restore your tone, authority, and role settings. Retry to reload the profile before making changes."
          actionLabel="Retry profile"
          onAction={() => {
            void loadProfile();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="AGENT PROFILE" showBack={true} fallbackHref="/agent" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Agent name ────────────────────────────────────────────────── */}
        <Input
          label="AGENT NAME"
          value={agentName}
          onChangeText={setAgentName}
          autoCapitalize="words"
          returnKeyType="next"
        />

        <View style={styles.fieldGap} />

        {/* ── Role title ────────────────────────────────────────────────── */}
        <Input
          label="ROLE TITLE"
          value={roleTitle}
          onChangeText={setRoleTitle}
          autoCapitalize="words"
          returnKeyType="done"
        />

        <Divider />

        {/* ── Tone ──────────────────────────────────────────────────────── */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.fieldLabel}>
          TONE
        </Text>
        <SelectorRow options={TONE_OPTIONS} value={tone} onChange={setTone} />

        <Divider />

        {/* ── Authority level ───────────────────────────────────────────── */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.fieldLabel}>
          AUTHORITY LEVEL
        </Text>
        <SelectorRow
          options={AUTHORITY_OPTIONS}
          value={authorityLevel}
          onChange={setAuthorityLevel}
        />

        <Divider />

        {/* ── Error ─────────────────────────────────────────────────────── */}
        {error && (
          <Text variant="caption" color={colors.coral} style={styles.errorText}>
            {error.toUpperCase()}
          </Text>
        )}

        {/* ── Save ──────────────────────────────────────────────────────── */}
        <View style={styles.saveRow}>
          <Button
            label={saveSuccess ? 'SAVED.' : 'SAVE PROFILE'}
            mode="primary"
            fullWidth
            onPress={handleSave}
            disabled={isLoading}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateTitle: {
    textAlign: 'center',
  },
  routeStateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.sm,
    width: '100%',
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  fieldGap: {
    height: spacing.md,
  },
  fieldLabel: {
    paddingVertical: spacing.sm,
  },
  selectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  selectorItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectorSep: {
    marginLeft: spacing.xs,
  },
  errorText: {
    paddingVertical: spacing.sm,
  },
  saveRow: {
    paddingTop: spacing.md,
  },
});
