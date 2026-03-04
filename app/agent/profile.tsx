import { useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput as RNTextInput,
} from 'react-native';
import {
  Appbar,
  Text,
  ActivityIndicator,
  Snackbar,
  Switch,
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import type { AgentProfile } from '../../lib/stores/agent-profile';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Design tokens ────────────────────────────────────────────────────────────

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  cardHover: '#1A1A2E',
  violet: '#7C3AED',
  violetLight: '#1E0A3C',
  violetGlow: 'rgba(124, 58, 237, 0.12)',
  violetBorder: '#7C3AED',
  border: '#2A2A4A',
  borderLight: '#1A1A2E',
  textPrimary: '#F0F0FF',
  textMuted: '#8888AA',
  textTertiary: '#555577',
  white: '#FFFFFF',
  success: '#10B981',
  warning: '#F59E0B',
} as const;

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_TEMPLATES = [
  { value: 'founder' as const, icon: 'rocket-launch', label: 'Founder', description: 'GTM + growth ops' },
  { value: 'coach' as const, icon: 'school', label: 'Coach', description: 'Warm, relationship-driven' },
  { value: 'agency' as const, icon: 'office-building', label: 'Agency', description: 'SDR + outbound ops' },
  { value: 'recruiter' as const, icon: 'account-search', label: 'Recruiter', description: 'Talent acquisition' },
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
    icon: 'eye-outline',
    label: 'Suggest Only',
    description: 'You approve everything',
  },
  {
    value: 'semi-auto' as const,
    icon: 'lightning-bolt',
    label: 'Semi-Auto',
    description: 'Auto low-risk, review the rest',
  },
  {
    value: 'auto' as const,
    icon: 'robot',
    label: 'Full Auto',
    description: 'Execute within guardrails',
  },
];

const BRAND_VOICE_MAX = 500;

// ─── Section card wrapper ─────────────────────────────────────────────────────

function SectionCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[sectionStyles.card, style]}>{children}</View>;
}

function SectionTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <View style={sectionStyles.titleRow}>
      <MaterialCommunityIcons name={icon as any} size={18} color={C.violet} />
      <Text style={sectionStyles.title}>{title}</Text>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: C.textPrimary,
  },
});

// ─── Selection card ───────────────────────────────────────────────────────────

interface SelectionCardProps {
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  compact?: boolean;
}

function SelectionCard({ selected, onPress, accessibilityLabel, children, compact }: SelectionCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        cardStyles.base,
        compact && cardStyles.compact,
        selected && cardStyles.selected,
        pressed && cardStyles.pressed,
      ]}
    >
      {selected && <View style={cardStyles.leftBorder} />}
      {children}
    </Pressable>
  );
}

const cardStyles = StyleSheet.create({
  base: {
    backgroundColor: C.surface,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  compact: {
    marginBottom: spacing.xs,
  },
  selected: {
    backgroundColor: C.violetGlow,
    borderColor: C.violetBorder,
  },
  pressed: {
    opacity: 0.8,
  },
  leftBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: C.violet,
  },
});

// ─── Form section: Role ───────────────────────────────────────────────────────

function RoleSection({
  value,
  onChange,
}: {
  value: AgentProfile['roleTemplate'];
  onChange: (v: AgentProfile['roleTemplate']) => void;
}) {
  return (
    <SectionCard>
      <SectionTitle icon="briefcase-outline" title="Role Template" />
      {ROLE_TEMPLATES.map((opt) => (
        <SelectionCard
          key={opt.value}
          selected={value === opt.value}
          onPress={() => onChange(opt.value)}
          accessibilityLabel={`${opt.label}: ${opt.description}`}
        >
          <View style={roleStyles.row}>
            <View style={[roleStyles.iconBg, value === opt.value && roleStyles.iconBgActive]}>
              <MaterialCommunityIcons
                name={opt.icon as any}
                size={18}
                color={value === opt.value ? C.white : C.textMuted}
              />
            </View>
            <View style={roleStyles.text}>
              <Text style={[roleStyles.label, value === opt.value && roleStyles.labelActive]}>
                {opt.label}
              </Text>
              <Text style={roleStyles.desc}>{opt.description}</Text>
            </View>
            {value === opt.value && (
              <MaterialCommunityIcons name="check-circle" size={18} color={C.violet} />
            )}
          </View>
        </SelectionCard>
      ))}
    </SectionCard>
  );
}

const roleStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm + 2,
    gap: spacing.sm,
  },
  iconBg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  iconBgActive: {
    backgroundColor: C.violet,
    borderColor: C.violet,
  },
  text: { flex: 1 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: C.textMuted,
  },
  labelActive: { color: C.textPrimary },
  desc: {
    fontSize: 12,
    color: C.textTertiary,
    marginTop: 1,
  },
});

// ─── Form section: Tone ───────────────────────────────────────────────────────

function ToneSection({
  value,
  onChange,
}: {
  value: AgentProfile['tone'];
  onChange: (v: AgentProfile['tone']) => void;
}) {
  return (
    <SectionCard>
      <SectionTitle icon="microphone-outline" title="Communication Tone" />
      <View style={toneStyles.grid}>
        {TONE_OPTIONS.map((opt) => (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityLabel={`${opt.label}: ${opt.description}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: value === opt.value }}
            style={({ pressed }) => [
              toneStyles.chip,
              value === opt.value && toneStyles.chipSelected,
              pressed && toneStyles.chipPressed,
            ]}
          >
            <Text style={[toneStyles.chipLabel, value === opt.value && toneStyles.chipLabelSelected]}>
              {opt.label}
            </Text>
            <Text style={toneStyles.chipDesc}>{opt.description}</Text>
          </Pressable>
        ))}
      </View>
    </SectionCard>
  );
}

const toneStyles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: C.surface,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    minWidth: 90,
  },
  chipSelected: {
    backgroundColor: C.violetGlow,
    borderColor: C.violet,
  },
  chipPressed: { opacity: 0.75 },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: C.textMuted,
  },
  chipLabelSelected: { color: C.textPrimary },
  chipDesc: {
    fontSize: 11,
    color: C.textTertiary,
    marginTop: 1,
  },
});

// ─── Form section: Primary Offer ──────────────────────────────────────────────

function OfferSection({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <SectionCard>
      <SectionTitle icon="bullseye-arrow" title="Primary Offer" />
      <View style={offerStyles.inputWrapper}>
        <RNTextInput
          value={value}
          onChangeText={onChange}
          placeholder="e.g. Book a strategy call, Download the guide"
          placeholderTextColor={C.textTertiary}
          style={offerStyles.input}
          accessibilityLabel="Primary offer CTA"
        />
      </View>
      <Text style={offerStyles.hint}>The main CTA your agent will promote in signatures and campaigns.</Text>
    </SectionCard>
  );
}

const offerStyles = StyleSheet.create({
  inputWrapper: {
    backgroundColor: C.surface,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  input: {
    color: C.textPrimary,
    fontSize: 14,
  },
  hint: {
    fontSize: 12,
    color: C.textTertiary,
  },
});

// ─── Form section: Authority ──────────────────────────────────────────────────

function AuthoritySection({
  value,
  onChange,
}: {
  value: AgentProfile['authorityLevel'];
  onChange: (v: AgentProfile['authorityLevel']) => void;
}) {
  return (
    <SectionCard>
      <SectionTitle icon="shield-lock-outline" title="Authority Level" />
      {AUTHORITY_OPTIONS.map((opt) => (
        <SelectionCard
          key={opt.value}
          selected={value === opt.value}
          onPress={() => onChange(opt.value)}
          accessibilityLabel={`${opt.label}: ${opt.description}`}
        >
          <View style={authStyles.row}>
            <View style={[authStyles.iconBg, value === opt.value && authStyles.iconBgActive]}>
              <MaterialCommunityIcons
                name={opt.icon as any}
                size={18}
                color={value === opt.value ? C.white : C.textMuted}
              />
            </View>
            <View style={authStyles.text}>
              <Text style={[authStyles.label, value === opt.value && authStyles.labelActive]}>
                {opt.label}
              </Text>
              <Text style={authStyles.desc}>{opt.description}</Text>
            </View>
            {value === opt.value && (
              <MaterialCommunityIcons name="check-circle" size={18} color={C.violet} />
            )}
          </View>
        </SelectionCard>
      ))}
    </SectionCard>
  );
}

const authStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm + 2,
    gap: spacing.sm,
  },
  iconBg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  iconBgActive: {
    backgroundColor: C.violet,
    borderColor: C.violet,
  },
  text: { flex: 1 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: C.textMuted,
  },
  labelActive: { color: C.textPrimary },
  desc: {
    fontSize: 12,
    color: C.textTertiary,
    marginTop: 1,
  },
});

// ─── Agent DNA section ────────────────────────────────────────────────────────

interface AgentDNAProps {
  brandVoice: string;
  onBrandVoiceChange: (v: string) => void;
  bannedPhrases: string[];
  onBannedPhrasesChange: (v: string[]) => void;
  maxSendsPerDay: number;
  onMaxSendsChange: (v: number) => void;
  requireApprovalForSignature: boolean;
  onRequireApprovalForSignatureChange: (v: boolean) => void;
  requireApprovalForCampaign: boolean;
  onRequireApprovalForCampaignChange: (v: boolean) => void;
}

function AgentDNA({
  brandVoice,
  onBrandVoiceChange,
  bannedPhrases,
  onBannedPhrasesChange,
  maxSendsPerDay,
  onMaxSendsChange,
  requireApprovalForSignature,
  onRequireApprovalForSignatureChange,
  requireApprovalForCampaign,
  onRequireApprovalForCampaignChange,
}: AgentDNAProps) {
  const [expanded, setExpanded] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');

  const addPhrase = () => {
    const trimmed = phraseInput.trim();
    if (trimmed.length === 0) return;
    if (bannedPhrases.includes(trimmed)) return;
    onBannedPhrasesChange([...bannedPhrases, trimmed]);
    setPhraseInput('');
  };

  const removePhrase = (phrase: string) => {
    onBannedPhrasesChange(bannedPhrases.filter((p) => p !== phrase));
  };

  return (
    <View style={dnaStyles.wrapper}>
      {/* Expand/collapse header */}
      <Pressable
        onPress={() => setExpanded((v) => !v)}
        accessibilityLabel={expanded ? 'Collapse Agent DNA section' : 'Expand Agent DNA section'}
        accessibilityRole="button"
        style={({ pressed }) => [dnaStyles.header, pressed && dnaStyles.headerPressed]}
      >
        <View style={dnaStyles.headerLeft}>
          <View style={dnaStyles.headerIconBg}>
            <MaterialCommunityIcons name="dna" size={18} color={C.violet} />
          </View>
          <View>
            <Text style={dnaStyles.headerTitle}>Agent DNA</Text>
            <Text style={dnaStyles.headerSub}>Advanced voice and guardrail settings</Text>
          </View>
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={22}
          color={C.textMuted}
        />
      </Pressable>

      {expanded && (
        <View style={dnaStyles.body}>
          {/* Brand voice */}
          <View style={dnaStyles.field}>
            <Text style={dnaStyles.fieldLabel}>Brand Voice</Text>
            <Text style={dnaStyles.fieldHint}>Describe how your brand communicates. This shapes your agent's writing style.</Text>
            <View style={dnaStyles.textareaWrapper}>
              <RNTextInput
                value={brandVoice}
                onChangeText={(t) => onBrandVoiceChange(t.slice(0, BRAND_VOICE_MAX))}
                placeholder="Describe your brand voice..."
                placeholderTextColor={C.textTertiary}
                multiline
                numberOfLines={4}
                style={dnaStyles.textarea}
                accessibilityLabel="Brand voice description"
                maxLength={BRAND_VOICE_MAX}
              />
              <Text style={dnaStyles.charCount}>
                {BRAND_VOICE_MAX - brandVoice.length} / {BRAND_VOICE_MAX}
              </Text>
            </View>
          </View>

          <View style={dnaStyles.divider} />

          {/* Banned phrases */}
          <View style={dnaStyles.field}>
            <Text style={dnaStyles.fieldLabel}>Banned Phrases</Text>
            <Text style={dnaStyles.fieldHint}>Your agent will never use these words or phrases.</Text>
            <View style={dnaStyles.phraseInputRow}>
              <RNTextInput
                value={phraseInput}
                onChangeText={setPhraseInput}
                placeholder='e.g. "synergy", "circle back"'
                placeholderTextColor={C.textTertiary}
                style={dnaStyles.phraseInput}
                onSubmitEditing={addPhrase}
                returnKeyType="done"
                accessibilityLabel="Add banned phrase"
              />
              <Pressable
                onPress={addPhrase}
                accessibilityLabel="Add phrase"
                style={({ pressed }) => [dnaStyles.addBtn, pressed && dnaStyles.addBtnPressed]}
              >
                <Text style={dnaStyles.addBtnText}>Add</Text>
              </Pressable>
            </View>
            {bannedPhrases.length > 0 && (
              <View style={dnaStyles.phraseChips}>
                {bannedPhrases.map((phrase) => (
                  <View key={phrase} style={dnaStyles.phraseChip}>
                    <Text style={dnaStyles.phraseChipText}>{phrase}</Text>
                    <Pressable
                      onPress={() => removePhrase(phrase)}
                      accessibilityLabel={`Remove "${phrase}"`}
                      hitSlop={8}
                    >
                      <MaterialCommunityIcons name="close-circle" size={16} color={C.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={dnaStyles.divider} />

          {/* Max sends per day */}
          <View style={dnaStyles.field}>
            <View style={dnaStyles.sliderHeader}>
              <Text style={dnaStyles.fieldLabel}>Max Sends Per Day</Text>
              <View style={dnaStyles.sliderValueBadge}>
                <Text style={dnaStyles.sliderValue}>{maxSendsPerDay}</Text>
              </View>
            </View>
            <Text style={dnaStyles.fieldHint}>Cap the number of automated sends your agent can make daily.</Text>
            {/* Custom stepper — avoids @react-native-community/slider dep */}
            <View style={dnaStyles.stepperRow}>
              <Pressable
                onPress={() => onMaxSendsChange(Math.max(10, maxSendsPerDay - 10))}
                accessibilityLabel="Decrease max sends"
                style={({ pressed }) => [dnaStyles.stepperBtn, pressed && { opacity: 0.7 }]}
              >
                <MaterialCommunityIcons name="minus" size={18} color={C.textPrimary} />
              </Pressable>
              <View style={dnaStyles.stepperTrack}>
                <View
                  style={[
                    dnaStyles.stepperFill,
                    { width: `${((maxSendsPerDay - 10) / 190) * 100}%` as any },
                  ]}
                />
              </View>
              <Pressable
                onPress={() => onMaxSendsChange(Math.min(200, maxSendsPerDay + 10))}
                accessibilityLabel="Increase max sends"
                style={({ pressed }) => [dnaStyles.stepperBtn, pressed && { opacity: 0.7 }]}
              >
                <MaterialCommunityIcons name="plus" size={18} color={C.textPrimary} />
              </Pressable>
            </View>
            <View style={dnaStyles.sliderRange}>
              <Text style={dnaStyles.sliderRangeText}>10</Text>
              <Text style={dnaStyles.sliderRangeText}>200</Text>
            </View>
          </View>

          <View style={dnaStyles.divider} />

          {/* Approval toggles */}
          <View style={dnaStyles.field}>
            <Text style={dnaStyles.fieldLabel}>Approval Requirements</Text>
            <Text style={dnaStyles.fieldHint}>Require explicit approval before your agent takes these actions.</Text>

            <View style={dnaStyles.toggleRow}>
              <View style={dnaStyles.toggleText}>
                <Text style={dnaStyles.toggleLabel}>Signature changes</Text>
                <Text style={dnaStyles.toggleDesc}>Require approval before modifying any email signature</Text>
              </View>
              <Switch
                value={requireApprovalForSignature}
                onValueChange={onRequireApprovalForSignatureChange}
                color={C.violet}
                accessibilityLabel="Require approval for signature changes"
              />
            </View>

            <View style={[dnaStyles.toggleRow, dnaStyles.toggleRowLast]}>
              <View style={dnaStyles.toggleText}>
                <Text style={dnaStyles.toggleLabel}>Campaign sends</Text>
                <Text style={dnaStyles.toggleDesc}>Require approval before sending any campaign emails</Text>
              </View>
              <Switch
                value={requireApprovalForCampaign}
                onValueChange={onRequireApprovalForCampaignChange}
                color={C.violet}
                accessibilityLabel="Require approval for campaign sends"
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const dnaStyles = StyleSheet.create({
  wrapper: {
    backgroundColor: C.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  headerPressed: { opacity: 0.8 },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.violetBorder,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: C.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: C.textMuted,
    marginTop: 1,
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  field: {
    paddingTop: spacing.md,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: C.textPrimary,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  fieldHint: {
    fontSize: 12,
    color: C.textTertiary,
    marginBottom: spacing.sm,
    lineHeight: 17,
  },
  textareaWrapper: {
    backgroundColor: C.surface,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.sm,
  },
  textarea: {
    color: C.textPrimary,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 11,
    color: C.textTertiary,
    textAlign: 'right',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: C.borderLight,
    marginTop: spacing.md,
  },
  phraseInputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  phraseInput: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    color: C.textPrimary,
    fontSize: 14,
  },
  addBtn: {
    backgroundColor: C.violet,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnPressed: { opacity: 0.8 },
  addBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: C.white,
  },
  phraseChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  phraseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.violetLight,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: C.violetBorder,
  },
  phraseChipText: {
    fontSize: 12,
    color: C.textPrimary,
  },
  sliderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sliderValueBadge: {
    backgroundColor: C.violetLight,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: C.violet,
  },
  sliderValue: {
    fontSize: 13,
    fontWeight: '700',
    color: C.textPrimary,
  },
  slider: {
    marginTop: spacing.xs,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperTrack: {
    flex: 1,
    height: 4,
    backgroundColor: C.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  stepperFill: {
    height: '100%',
    backgroundColor: C.violet,
    borderRadius: 2,
  },
  sliderRange: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sliderRangeText: {
    fontSize: 11,
    color: C.textTertiary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  toggleRowLast: {
    borderBottomWidth: 0,
  },
  toggleText: { flex: 1, marginRight: spacing.md },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: C.textPrimary,
  },
  toggleDesc: {
    fontSize: 12,
    color: C.textTertiary,
    marginTop: 2,
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentProfileScreen() {
  const { profile, isLoading, error, loadProfile, saveProfile } = useAgentProfileStore();

  const [roleTemplate, setRoleTemplate] = useState<AgentProfile['roleTemplate']>('founder');
  const [tone, setTone] = useState<AgentProfile['tone']>('direct');
  const [primaryOffer, setPrimaryOffer] = useState('');
  const [authorityLevel, setAuthorityLevel] = useState<AgentProfile['authorityLevel']>('suggest');

  // Agent DNA state
  const [brandVoice, setBrandVoice] = useState('');
  const [bannedPhrases, setBannedPhrases] = useState<string[]>([]);
  const [maxSendsPerDay, setMaxSendsPerDay] = useState(50);
  const [requireApprovalForSignature, setRequireApprovalForSignature] = useState(true);
  const [requireApprovalForCampaign, setRequireApprovalForCampaign] = useState(true);

  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  useEffect(() => {
    if (profile) {
      setRoleTemplate(profile.roleTemplate);
      setTone(profile.tone);
      setPrimaryOffer(profile.primaryOffer ?? '');
      setAuthorityLevel(profile.authorityLevel);
      setBrandVoice(profile.brandVoice ?? '');
      setBannedPhrases(profile.bannedPhrases ?? []);
      setMaxSendsPerDay(profile.guardrails?.maxSendsPerDay ?? 50);
      setRequireApprovalForSignature(profile.guardrails?.requireApprovalForSignature ?? true);
      setRequireApprovalForCampaign(profile.guardrails?.requireApprovalForCampaign ?? true);
    }
  }, [profile]);

  const handleSave = async () => {
    await saveProfile({
      roleTemplate,
      tone,
      primaryOffer: primaryOffer.trim() || null,
      authorityLevel,
      brandVoice: brandVoice.trim() || null,
      bannedPhrases,
      guardrails: {
        maxSendsPerDay,
        requireApprovalForSignature,
        requireApprovalForCampaign,
      },
    });
    setSaveSuccess(true);
  };

  if (isLoading && !profile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={C.violet} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Appbar.Header style={styles.appbar}>
        <Appbar.BackAction onPress={() => router.back()} iconColor={C.textPrimary} />
        <Appbar.Content
          title="Agent Profile"
          subtitle="Edit your agent settings"
          titleStyle={styles.appbarTitle}
          subtitleStyle={styles.appbarSubtitle}
        />
      </Appbar.Header>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <RoleSection value={roleTemplate} onChange={setRoleTemplate} />
        <ToneSection value={tone} onChange={setTone} />
        <OfferSection value={primaryOffer} onChange={setPrimaryOffer} />
        <AuthoritySection value={authorityLevel} onChange={setAuthorityLevel} />

        {/* Agent DNA — expandable advanced section */}
        <AgentDNA
          brandVoice={brandVoice}
          onBrandVoiceChange={setBrandVoice}
          bannedPhrases={bannedPhrases}
          onBannedPhrasesChange={setBannedPhrases}
          maxSendsPerDay={maxSendsPerDay}
          onMaxSendsChange={setMaxSendsPerDay}
          requireApprovalForSignature={requireApprovalForSignature}
          onRequireApprovalForSignatureChange={setRequireApprovalForSignature}
          requireApprovalForCampaign={requireApprovalForCampaign}
          onRequireApprovalForCampaignChange={setRequireApprovalForCampaign}
        />

        <Pressable
          onPress={handleSave}
          disabled={isLoading}
          accessibilityLabel="Save agent profile changes"
          style={({ pressed }) => [styles.saveBtn, pressed && styles.saveBtnPressed]}
        >
          {isLoading ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <>
              <MaterialCommunityIcons name="content-save-outline" size={18} color={C.white} />
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </>
          )}
        </Pressable>
      </ScrollView>

      <Snackbar
        visible={saveSuccess}
        onDismiss={() => setSaveSuccess(false)}
        duration={3000}
        style={styles.snackbar}
      >
        Profile saved successfully
      </Snackbar>

      <Snackbar
        visible={!!error}
        onDismiss={() => {}}
        duration={4000}
        style={styles.snackbarError}
      >
        {error}
      </Snackbar>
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
    backgroundColor: C.bg,
  },
  appbar: {
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  appbarTitle: {
    color: C.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  appbarSubtitle: {
    color: C.textMuted,
    fontSize: 12,
  },
  scroll: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: C.violet,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
  saveBtnPressed: { opacity: 0.8 },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: C.white,
  },
  snackbar: {
    backgroundColor: '#10B981',
  },
  snackbarError: {
    backgroundColor: '#FF4D6A',
  },
});
