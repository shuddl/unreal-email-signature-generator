import { useEffect, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput as RNTextInput,
  Animated,
  Text,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { usePlanStore } from '../../lib/stores/plan';
import { colors, radius, spacing, touchTarget } from '../../lib/constants/design';

// ─── Design tokens ────────────────────────────────────────────────────────────

const C = {
  bg: colors.bg,
  surface: colors.surface,
  card: colors.surface,
  cardHover: colors.surface,
  violet: colors.coral,
  violetLight: colors.coralMuted,
  violetGlow: colors.coralMuted,
  violetBorder: colors.coral,
  border: colors.border,
  textPrimary: colors.fg,
  textMuted: colors.fgSecondary,
  textTertiary: colors.fgTertiary,
  white: colors.white,
  success: colors.success,
  warning: colors.warning,
} as const;

// ─── Data ─────────────────────────────────────────────────────────────────────

const ROLE_OPTIONS = [
  {
    value: 'founder' as const,
    emoji: '🚀',
    label: 'Founder',
    description: 'GTM, growth, and distribution ops',
  },
  {
    value: 'coach' as const,
    emoji: '🎓',
    label: 'Coach',
    description: 'Warm relationships and nurture sequences',
  },
  {
    value: 'agency' as const,
    emoji: '🏢',
    label: 'Agency',
    description: 'SDR outbound and client acquisition',
  },
  {
    value: 'recruiter' as const,
    emoji: '🔍',
    label: 'Recruiter',
    description: 'Talent acquisition and outreach',
  },
];

const TONE_OPTIONS = [
  { value: 'direct' as const, label: 'Direct', description: 'Straight to the point' },
  { value: 'warm' as const, label: 'Warm', description: 'Personal and approachable' },
  { value: 'minimal' as const, label: 'Minimal', description: 'Clean and efficient' },
  { value: 'playful' as const, label: 'Playful', description: 'Light and energetic' },
  { value: 'premium' as const, label: 'Premium', description: 'Elevated and polished' },
];

const AUTHORITY_OPTIONS = [
  {
    value: 'suggest' as const,
    emoji: '👁',
    label: 'Suggest Only',
    description: 'I review every action before anything happens',
    badge: 'Recommended',
    warning: null,
  },
  {
    value: 'semi-auto' as const,
    emoji: '⚡',
    label: 'Semi-Auto',
    description: 'Auto-execute low-risk actions, review the rest',
    badge: null,
    warning: null,
  },
  {
    value: 'auto' as const,
    emoji: '🤖',
    label: 'Full Auto',
    description: 'Execute within guardrails',
    badge: null,
    warning: 'Can be changed anytime',
  },
];

const OFFER_SUGGESTIONS = ['Book a call', 'Free consultation', 'Download guide'];

const ROLE_TITLES: Record<string, string> = {
  founder: 'GTM Ops Agent',
  coach: 'Coaching Ops Agent',
  agency: 'SDR Ops Agent',
  recruiter: 'Talent Acquisition Agent',
};

const STEP_META = [
  { emoji: '💼', title: "What's your role?", subtitle: 'Pick the mode that fits your business' },
  { emoji: '🎛', title: "What's your tone?", subtitle: 'How should your agent communicate?' },
  {
    emoji: '⭐',
    title: 'What are you offering?',
    subtitle: 'The main CTA your agent will promote',
  },
  { emoji: '🛡', title: 'How much control?', subtitle: "Set your agent's autonomy level" },
];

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
        <Text style={styles.routeStateBadgeText}>{eyebrow}</Text>
      </View>
      <Text style={styles.routeStateTitle}>{title}</Text>
      <Text style={styles.routeStateBody}>{body}</Text>
      <Pressable
        onPress={onAction}
        accessibilityLabel={actionLabel}
        style={({ pressed }) => [styles.routeStateAction, pressed && styles.btnPressed]}
      >
        <Text style={styles.routeStateActionText}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type RoleValue = 'founder' | 'coach' | 'agency' | 'recruiter';
type ToneValue = 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
type AuthorityValue = 'suggest' | 'semi-auto' | 'auto';

interface SelectionCardProps {
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  style?: object;
  testID?: string;
}

function SelectionCard({
  selected,
  onPress,
  accessibilityLabel,
  children,
  style,
  testID,
}: SelectionCardProps) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        cardStyles.base,
        selected && cardStyles.selected,
        pressed && cardStyles.pressed,
        style,
      ]}
    >
      {selected && <View style={cardStyles.leftBorder} />}
      {children}
    </Pressable>
  );
}

const cardStyles = StyleSheet.create({
  base: {
    backgroundColor: C.card,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    marginBottom: spacing.sm,
    minHeight: touchTarget.min,
  },
  selected: {
    backgroundColor: C.violetGlow,
    borderColor: C.violetBorder,
  },
  pressed: {
    opacity: 0.85,
  },
  leftBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: C.violet,
    borderTopLeftRadius: radius.none,
    borderBottomLeftRadius: radius.none,
  },
});

// ─── Steps ────────────────────────────────────────────────────────────────────

interface StepRoleProps {
  value: RoleValue;
  onChange: (v: RoleValue) => void;
}

function StepRole({ value, onChange }: StepRoleProps) {
  return (
    <View>
      {ROLE_OPTIONS.map((opt) => (
        <SelectionCard
          key={opt.value}
          selected={value === opt.value}
          onPress={() => onChange(opt.value)}
          accessibilityLabel={`${opt.label}: ${opt.description}`}
          testID={`agent-setup-role-${opt.value}`}
        >
          <View style={stepStyles.roleRow}>
            <View
              style={[stepStyles.iconCircle, value === opt.value && stepStyles.iconCircleActive]}
            >
              <Text style={stepStyles.iconEmoji}>{opt.emoji}</Text>
            </View>
            <View style={stepStyles.roleText}>
              <Text
                style={[stepStyles.roleTitle, value === opt.value && stepStyles.roleTitleActive]}
              >
                {opt.label}
              </Text>
              <Text style={stepStyles.roleDesc}>{opt.description}</Text>
            </View>
            {value === opt.value && <Text style={stepStyles.checkIcon}>✓</Text>}
          </View>
        </SelectionCard>
      ))}
    </View>
  );
}

interface StepToneProps {
  value: ToneValue;
  onChange: (v: ToneValue) => void;
}

function StepTone({ value, onChange }: StepToneProps) {
  // 2-column grid
  const rows: (typeof TONE_OPTIONS)[] = [];
  for (let i = 0; i < TONE_OPTIONS.length; i += 2) {
    rows.push(TONE_OPTIONS.slice(i, i + 2));
  }

  return (
    <View>
      {rows.map((row, ri) => (
        <View key={ri} style={stepStyles.toneRow}>
          {row.map((opt) => (
            <SelectionCard
              key={opt.value}
              selected={value === opt.value}
              onPress={() => onChange(opt.value)}
              accessibilityLabel={`${opt.label}: ${opt.description}`}
              style={stepStyles.toneCard}
            >
              <View style={stepStyles.toneContent}>
                <Text
                  style={[stepStyles.toneLabel, value === opt.value && stepStyles.toneLabelActive]}
                >
                  {opt.label}
                </Text>
                <Text style={stepStyles.toneDesc}>{opt.description}</Text>
              </View>
            </SelectionCard>
          ))}
          {/* fill empty cell in last row if odd count */}
          {row.length < 2 &&
            Array(2 - row.length)
              .fill(null)
              .map((_, i) => <View key={`empty-${i}`} style={stepStyles.toneCard} />)}
        </View>
      ))}
    </View>
  );
}

interface StepOfferProps {
  value: string;
  onChange: (v: string) => void;
}

function StepOffer({ value, onChange }: StepOfferProps) {
  const MAX = 120;
  const remaining = MAX - value.length;

  return (
    <View>
      <View style={stepStyles.offerInputWrapper}>
        <RNTextInput
          value={value}
          onChangeText={(t) => onChange(t.slice(0, MAX))}
          placeholder="e.g. Book a 30-min strategy call, Download our growth playbook"
          placeholderTextColor={C.textTertiary}
          multiline
          numberOfLines={4}
          style={stepStyles.offerInput}
          accessibilityLabel="Primary offer CTA"
          maxLength={MAX}
        />
        <Text style={[stepStyles.charCount, remaining < 20 && stepStyles.charCountWarn]}>
          {remaining} left
        </Text>
      </View>

      <Text style={stepStyles.quickFillLabel}>Quick fill</Text>
      <View style={stepStyles.suggestionRow}>
        {OFFER_SUGGESTIONS.map((s) => (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            style={({ pressed }) => [stepStyles.suggestionChip, pressed && stepStyles.pressed]}
            accessibilityLabel={`Use "${s}" as your offer`}
          >
            <Text style={stepStyles.suggestionText}>{s}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

interface StepAuthorityProps {
  value: AuthorityValue;
  onChange: (v: AuthorityValue) => void;
}

function StepAuthority({ value, onChange }: StepAuthorityProps) {
  return (
    <View>
      {AUTHORITY_OPTIONS.map((opt) => (
        <SelectionCard
          key={opt.value}
          selected={value === opt.value}
          onPress={() => onChange(opt.value)}
          accessibilityLabel={`${opt.label}: ${opt.description}`}
        >
          <View style={stepStyles.authRow}>
            <View
              style={[stepStyles.iconCircle, value === opt.value && stepStyles.iconCircleActive]}
            >
              <Text style={stepStyles.iconEmoji}>{opt.emoji}</Text>
            </View>
            <View style={stepStyles.authText}>
              <View style={stepStyles.authTitleRow}>
                <Text
                  style={[stepStyles.roleTitle, value === opt.value && stepStyles.roleTitleActive]}
                >
                  {opt.label}
                </Text>
                {opt.badge && (
                  <View style={stepStyles.badge}>
                    <Text style={stepStyles.badgeText}>{opt.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={stepStyles.roleDesc}>{opt.description}</Text>
              {opt.warning && (
                <View style={stepStyles.warningRow}>
                  <Text style={stepStyles.warningIcon}>⚠</Text>
                  <Text style={stepStyles.warningText}>{opt.warning}</Text>
                </View>
              )}
            </View>
            {value === opt.value && <Text style={stepStyles.checkIcon}>✓</Text>}
          </View>
        </SelectionCard>
      ))}
    </View>
  );
}

// ─── Completion screen ────────────────────────────────────────────────────────

interface CompletionScreenProps {
  roleTemplate: RoleValue;
  tone: ToneValue;
  authorityLevel: AuthorityValue;
  primaryOffer: string;
  isLoading: boolean;
  onStart: () => void;
}

function CompletionScreen({
  roleTemplate,
  tone,
  authorityLevel,
  primaryOffer,
  isLoading,
  onStart,
}: CompletionScreenProps) {
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ])
    ).start();
  }, [glowAnim]);

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.85] });
  const roleTitle = ROLE_TITLES[roleTemplate] ?? 'Ops Agent';

  const authorityLabel =
    AUTHORITY_OPTIONS.find((a) => a.value === authorityLevel)?.label ?? authorityLevel;
  const toneLabel = TONE_OPTIONS.find((t) => t.value === tone)?.label ?? tone;
  const offerSnippet =
    primaryOffer.length > 0
      ? primaryOffer.slice(0, 30) + (primaryOffer.length > 30 ? '…' : '')
      : 'No offer set';

  return (
    <View style={completionStyles.container}>
      <View style={completionStyles.glowWrapper}>
        <Animated.View style={[completionStyles.glow, { opacity: glowOpacity }]} />
        <View style={completionStyles.robotCircle}>
          <Text style={completionStyles.robotEmoji}>🤖</Text>
        </View>
      </View>

      <Text style={completionStyles.heading}>Meet {roleTitle}</Text>
      <Text style={completionStyles.sub}>Your agent is configured and ready to work.</Text>

      <View style={completionStyles.chips}>
        <View style={completionStyles.chip}>
          <Text style={completionStyles.chipEmoji}>🎙</Text>
          <Text style={completionStyles.chipText}>{toneLabel}</Text>
        </View>
        <View style={completionStyles.chip}>
          <Text style={completionStyles.chipEmoji}>🔒</Text>
          <Text style={completionStyles.chipText}>{authorityLabel}</Text>
        </View>
        <View style={completionStyles.chip}>
          <Text style={completionStyles.chipEmoji}>🎯</Text>
          <Text style={completionStyles.chipText}>{offerSnippet}</Text>
        </View>
      </View>

      <Pressable
        onPress={onStart}
        disabled={isLoading}
        accessibilityLabel="Start working with your agent"
        style={({ pressed }) => [
          completionStyles.startBtn,
          pressed && completionStyles.startBtnPressed,
        ]}
      >
        {isLoading ? (
          <ActivityIndicator color={C.white} size="small" />
        ) : (
          <>
            <Text style={completionStyles.startBtnEmoji}>▶</Text>
            <Text style={completionStyles.startBtnText}>Start Working</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const completionStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  glowWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  glow: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: C.violet,
  },
  robotCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: C.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotEmoji: { fontSize: 48 },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: C.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  sub: {
    fontSize: 15,
    color: C.textMuted,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.violetLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: C.violet,
  },
  chipEmoji: { fontSize: 13 },
  chipText: {
    fontSize: 13,
    color: C.textPrimary,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: C.textPrimary,
    borderRadius: radius.none,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.xxl,
    minWidth: 220,
    minHeight: touchTarget.min,
  },
  startBtnPressed: { opacity: 0.8 },
  startBtnEmoji: { fontSize: 18, color: C.white },
  startBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: C.white,
  },
});

// ─── Step shared styles ───────────────────────────────────────────────────────

const stepStyles = StyleSheet.create({
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  iconCircleActive: {
    backgroundColor: C.violet,
    borderColor: C.violet,
  },
  iconEmoji: { fontSize: 20 },
  checkIcon: { fontSize: 18, color: C.violet, fontWeight: '700' },
  roleText: { flex: 1 },
  roleTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.textMuted,
  },
  roleTitleActive: { color: C.textPrimary },
  roleDesc: {
    fontSize: 13,
    color: C.textTertiary,
    marginTop: 2,
  },
  toneRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  toneCard: {
    flex: 1,
    marginBottom: 0,
  },
  toneContent: {
    padding: spacing.sm,
    paddingVertical: spacing.md,
  },
  toneLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: C.textMuted,
    marginBottom: 2,
  },
  toneLabelActive: { color: C.textPrimary },
  toneDesc: {
    fontSize: 11,
    color: C.textTertiary,
    lineHeight: 15,
  },
  offerInputWrapper: {
    backgroundColor: C.card,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  offerInput: {
    color: C.textPrimary,
    fontSize: 15,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: C.textTertiary,
    textAlign: 'right',
    marginTop: spacing.xs,
  },
  charCountWarn: { color: C.warning },
  quickFillLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: C.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  suggestionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  suggestionChip: {
    backgroundColor: C.violetLight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: C.violet,
  },
  pressed: { opacity: 0.7 },
  suggestionText: {
    fontSize: 13,
    color: C.textPrimary,
  },
  authRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    gap: spacing.md,
  },
  authText: { flex: 1 },
  authTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 2,
  },
  badge: {
    backgroundColor: C.violet,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: C.white,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  warningIcon: { fontSize: 11, color: C.warning },
  warningText: {
    fontSize: 11,
    color: C.warning,
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentSetupScreen() {
  const { profile, isLoading, error, loadProfile, createDefaultProfile, saveProfile } =
    useAgentProfileStore();
  const { canUseFeature, isLoading: isPlanLoading } = usePlanStore();

  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [roleTemplate, setRoleTemplate] = useState<RoleValue>('founder');
  const [tone, setTone] = useState<ToneValue>('direct');
  const [primaryOffer, setPrimaryOffer] = useState('');
  const [authorityLevel, setAuthorityLevel] = useState<AuthorityValue>('suggest');
  const [hasChecked, setHasChecked] = useState(false);

  const TOTAL_STEPS = 4;

  useEffect(() => {
    loadProfile().then(() => setHasChecked(true));
  }, [loadProfile]);

  useEffect(() => {
    if (!hasChecked || isPlanLoading) return;

    if (!canUseFeature('agentEnabled')) {
      router.replace('/paywall');
      return;
    }

    if (profile) {
      router.replace('/agent/dashboard');
    }
  }, [hasChecked, profile, isPlanLoading, canUseFeature]);

  if (!hasChecked || isLoading || isPlanLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={C.violet} />
      </View>
    );
  }

  if (hasChecked && error && !profile) {
    return (
      <View style={styles.root}>
        <RouteStatePanel
          eyebrow="Load issue"
          title="Agent setup failed to load"
          body="We could not load your agent profile. Retry to restore setup before choosing tone, offer, and control rules."
          actionLabel="Retry agent setup"
          onAction={() => {
            void loadProfile();
          }}
        />
      </View>
    );
  }

  const handleFinish = async () => {
    setDone(true);
    await createDefaultProfile(roleTemplate);
    await saveProfile({ tone, primaryOffer: primaryOffer.trim() || null, authorityLevel });
  };

  const handleStart = () => {
    router.replace('/agent/dashboard');
  };

  const stepMeta = STEP_META[step];

  // ── Completion state ──
  if (done) {
    return (
      <View style={[styles.root, styles.centered]}>
        <CompletionScreen
          roleTemplate={roleTemplate}
          tone={tone}
          authorityLevel={authorityLevel}
          primaryOffer={primaryOffer}
          isLoading={isLoading}
          onStart={handleStart}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Step indicator dots */}
        <View
          style={styles.dotsRow}
          accessibilityRole="progressbar"
          accessibilityValue={{ now: step, min: 0, max: TOTAL_STEPS - 1 }}
        >
          {Array(TOTAL_STEPS)
            .fill(null)
            .map((_, i) => (
              <View
                key={i}
                style={[styles.dot, i < step && styles.dotPast, i === step && styles.dotActive]}
              />
            ))}
        </View>

        {/* Step header */}
        <View style={styles.header}>
          <View style={styles.stepIconBg}>
            <Text style={styles.stepEmoji}>{stepMeta.emoji}</Text>
          </View>
          <Text style={styles.stepTitle}>{stepMeta.title}</Text>
          <Text style={styles.stepSubtitle}>{stepMeta.subtitle}</Text>
        </View>

        {/* Step content */}
        <View style={styles.stepContent}>
          {step === 0 && <StepRole value={roleTemplate} onChange={setRoleTemplate} />}
          {step === 1 && <StepTone value={tone} onChange={setTone} />}
          {step === 2 && <StepOffer value={primaryOffer} onChange={setPrimaryOffer} />}
          {step === 3 && <StepAuthority value={authorityLevel} onChange={setAuthorityLevel} />}
        </View>

        {/* Navigation */}
        <View style={styles.navRow}>
          {step > 0 ? (
            <Pressable
              onPress={() => setStep((s) => s - 1)}
              style={({ pressed }) => [styles.backBtn, pressed && styles.btnPressed]}
              accessibilityLabel="Go back to previous step"
            >
              <Text style={styles.backBtnText}>← Back</Text>
            </Pressable>
          ) : (
            <View />
          )}

          {step < TOTAL_STEPS - 1 ? (
            <Pressable
              onPress={() => setStep((s) => s + 1)}
              style={({ pressed }) => [styles.nextBtn, pressed && styles.btnPressed]}
              accessibilityLabel="Continue to next step"
            >
              <Text style={styles.nextBtnText}>Continue →</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleFinish}
              disabled={isLoading}
              style={({ pressed }) => [styles.nextBtn, pressed && styles.btnPressed]}
              accessibilityLabel="Hire your agent"
            >
              {isLoading ? (
                <ActivityIndicator color={C.white} size="small" />
              ) : (
                <Text style={styles.nextBtnText}>Hire Agent ✓</Text>
              )}
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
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
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
    backgroundColor: C.violetLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: C.violet,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  routeStateTitle: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    color: C.textPrimary,
    textAlign: 'center',
  },
  routeStateBody: {
    fontSize: 15,
    lineHeight: 22,
    color: C.textMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateAction: {
    marginTop: spacing.sm,
    backgroundColor: C.textPrimary,
    borderRadius: radius.none,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: C.white,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
  },

  // Dots
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: 'transparent',
  },
  dotPast: {
    backgroundColor: C.violetLight,
    borderColor: C.violet,
  },
  dotActive: {
    backgroundColor: C.violet,
    borderColor: C.violet,
    width: 24,
    borderRadius: 4,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  stepIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: C.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: C.violetBorder,
  },
  stepEmoji: { fontSize: 36 },
  stepTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: C.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  stepSubtitle: {
    fontSize: 15,
    color: C.textMuted,
    textAlign: 'center',
  },

  // Step content
  stepContent: {
    marginBottom: spacing.xl,
  },

  // Nav
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  backBtnText: {
    fontSize: 15,
    color: C.textMuted,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.textPrimary,
    borderRadius: radius.none,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: touchTarget.min,
  },
  nextBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: C.white,
  },
  btnPressed: { opacity: 0.8 },
});
