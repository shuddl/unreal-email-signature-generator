import { useCallback, useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  Text,
  TouchableOpacity,
  Pressable,
  TextInput,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { evaluateExperiment } from '../../lib/agent/ab-testing';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import type { CampaignRecord } from '../../lib/types/campaign';
import { colors, radius, spacing, touchTarget } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

// ─── Colors ───────────────────────────────────────────────────────────────────

const C = {
  bg: colors.bg,
  surface: colors.surface,
  card: colors.surface,
  border: colors.border,
  text: colors.fg,
  textMuted: colors.fgSecondary,
  textTertiary: colors.fgTertiary,
  primary: colors.fg,
  primaryContainer: colors.coralMuted,
  error: colors.coral,
  warning: colors.warning,
  success: colors.success,
  white: colors.white,
  onSurface: colors.fg,
} as const;

// ─── Channel config ───────────────────────────────────────────────────────────

type Channel = 'email' | 'x' | 'linkedin';

const CHANNELS: { value: Channel; label: string; color: string }[] = [
  { value: 'email', label: 'Email', color: C.primary },
  { value: 'x', label: 'X Thread', color: '#000000' },
  { value: 'linkedin', label: 'LinkedIn', color: '#0077B5' },
];

const CHANNEL_LABELS: Record<Channel, string> = {
  email: 'Email',
  x: 'X Thread',
  linkedin: 'LinkedIn',
};
const CHANNEL_COLORS: Record<Channel, string> = {
  email: C.primary,
  x: '#000000',
  linkedin: '#0077B5',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getChannel(campaign: CampaignRecord): Channel {
  const raw = campaign.contentConfig?.channel;
  if (raw === 'x' || raw === 'linkedin') return raw as Channel;
  return 'email';
}
function getGoal(campaign: CampaignRecord): number {
  const raw = campaign.contentConfig?.goalCtr;
  return typeof raw === 'number' ? raw : 5;
}
function getSends(campaign: CampaignRecord): number {
  const raw = campaign.contentConfig?.sends;
  return typeof raw === 'number' ? raw : 0;
}
function getCtaVariant(campaign: CampaignRecord): string | null {
  const raw = campaign.contentConfig?.ctaVariant;
  return typeof raw === 'string' ? raw : null;
}
function getVariantCount(campaign: CampaignRecord): number {
  const raw = campaign.contentConfig?.variantCount;
  return typeof raw === 'number' ? raw : 1;
}
function getVariantAClicks(campaign: CampaignRecord): number {
  const raw = campaign.contentConfig?.variantAClicks;
  return typeof raw === 'number' ? raw : 0;
}
function getVariantBClicks(campaign: CampaignRecord): number {
  const raw = campaign.contentConfig?.variantBClicks;
  return typeof raw === 'number' ? raw : 0;
}
function getScheduledDate(campaign: CampaignRecord): string {
  if (campaign.scheduleRules.type === 'one_time') {
    return formatDateLabel(campaign.scheduleRules.startDate);
  }
  return campaign.createdAt ? formatDateLabel(campaign.createdAt) : '—';
}
function formatDateLabel(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
function formatCreatedDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

// ─── Progress bar ─────────────────────────────────────────────────────────────

function ProgressBar({ progress, color }: { progress: number; color: string }) {
  return (
    <View style={pbStyles.track}>
      <View
        style={[
          pbStyles.fill,
          { width: `${Math.min(progress * 100, 100)}%` as any, backgroundColor: color },
        ]}
      />
    </View>
  );
}
const pbStyles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}
function EmptyRow() {
  return <Text style={styles.emptyRow}>None yet</Text>;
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
        <Text style={styles.routeStateBadgeText}>{eyebrow}</Text>
      </View>
      <Text style={styles.routeStateTitle}>{title}</Text>
      <Text style={styles.routeStateBody}>{body}</Text>
      <TouchableOpacity
        style={styles.routeStateAction}
        onPress={onAction}
        accessibilityLabel={actionLabel}
      >
        <Text style={styles.routeStateActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Active card ──────────────────────────────────────────────────────────────

function ActiveCard({
  campaign,
  onPause,
}: {
  campaign: CampaignRecord;
  onPause: (id: string) => void;
}) {
  const channel = getChannel(campaign);
  const goal = getGoal(campaign);
  const sends = getSends(campaign);
  const ctaVariant = getCtaVariant(campaign);
  const progress = goal > 0 ? Math.min(sends / goal, 1) : 0;
  const channelColor = CHANNEL_COLORS[channel];

  return (
    <View style={styles.card} testID={`campaign-console-card-active-${campaign.id}`}>
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {campaign.name}
        </Text>
        <View style={[styles.channelBadge, { backgroundColor: channelColor + '18' }]}>
          <Text style={[styles.channelBadgeText, { color: channelColor }]}>
            {CHANNEL_LABELS[channel]}
          </Text>
        </View>
      </View>
      {ctaVariant ? (
        <View style={styles.ctaChip}>
          <Text style={styles.ctaChipText}>{ctaVariant}</Text>
        </View>
      ) : null}
      <View style={styles.progressRow}>
        <Text style={styles.progressLabel}>
          {sends} / {goal} sends
        </Text>
        <Text style={styles.progressPct}>{goal > 0 ? `${Math.round(progress * 100)}%` : '0%'}</Text>
      </View>
      <ProgressBar progress={progress} color={C.primary} />
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnOutline]}
          onPress={() => onPause(campaign.id)}
          accessibilityLabel="Pause campaign"
        >
          <Text style={[styles.actionBtnText, { color: C.warning }]}>Pause</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Testing card (A/B) ───────────────────────────────────────────────────────

function TestingCard({
  campaign,
  onPickWinner,
}: {
  campaign: CampaignRecord;
  onPickWinner: (id: string) => void;
}) {
  const aClicks = getVariantAClicks(campaign);
  const bClicks = getVariantBClicks(campaign);
  const total = aClicks + bClicks;

  return (
    <View style={styles.card} testID={`campaign-console-card-testing-${campaign.id}`}>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {campaign.name}
      </Text>
      <View style={styles.abRow}>
        <View style={styles.abVariant}>
          <Text style={styles.abLabel}>Variant A</Text>
          <Text style={styles.abClicks}>{aClicks} clicks</Text>
          <ProgressBar progress={total > 0 ? aClicks / total : 0.5} color={C.primary} />
        </View>
        <View style={styles.abDivider} />
        <View style={styles.abVariant}>
          <Text style={styles.abLabel}>Variant B</Text>
          <Text style={styles.abClicks}>{bClicks} clicks</Text>
          <ProgressBar progress={total > 0 ? bClicks / total : 0.5} color={C.success} />
        </View>
      </View>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnFilled]}
          onPress={() => onPickWinner(campaign.id)}
          accessibilityLabel="Pick winner"
        >
          <Text style={[styles.actionBtnText, { color: C.white }]}>Pick Winner</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Draft card ───────────────────────────────────────────────────────────────

function DraftCard({
  campaign,
  onLaunch,
  onEdit,
}: {
  campaign: CampaignRecord;
  onLaunch: (id: string) => void;
  onEdit: (id: string) => void;
}) {
  return (
    <View style={styles.card} testID={`campaign-console-card-draft-${campaign.id}`}>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {campaign.name}
      </Text>
      <Text style={styles.metaText}>Created {formatCreatedDate(campaign.createdAt)}</Text>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnFilled]}
          onPress={() => onLaunch(campaign.id)}
          accessibilityLabel="Launch campaign"
        >
          <Text style={[styles.actionBtnText, { color: C.white }]}>Launch</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnOutline]}
          onPress={() => onEdit(campaign.id)}
          accessibilityLabel="Edit campaign"
        >
          <Text style={styles.actionBtnText}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Scheduled card ───────────────────────────────────────────────────────────

function ScheduledCard({
  campaign,
  onCancel,
}: {
  campaign: CampaignRecord;
  onCancel: (id: string) => void;
}) {
  return (
    <View style={styles.card} testID={`campaign-console-card-scheduled-${campaign.id}`}>
      <Text style={styles.cardTitle} numberOfLines={1}>
        {campaign.name}
      </Text>
      <Text style={styles.metaText}>Scheduled for {getScheduledDate(campaign)}</Text>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.actionBtnOutline]}
          onPress={() => onCancel(campaign.id)}
          accessibilityLabel="Cancel campaign"
        >
          <Text style={[styles.actionBtnText, { color: C.error }]}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── New Campaign Modal ───────────────────────────────────────────────────────

function NewCampaignModal({
  visible,
  onDismiss,
  onCreated,
}: {
  visible: boolean;
  onDismiss: () => void;
  onCreated: () => void;
}) {
  const { createCampaign } = useCampaignStore();

  const [name, setName] = useState('');
  const [channel, setChannel] = useState<Channel>('email');
  const [goalCtr, setGoalCtr] = useState('');
  const [bodyCopy, setBodyCopy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setName('');
    setChannel('email');
    setGoalCtr('');
    setBodyCopy('');
    setFormError(null);
  }, []);

  const handleDismiss = useCallback(() => {
    resetForm();
    onDismiss();
  }, [resetForm, onDismiss]);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      setFormError('Campaign name is required.');
      return;
    }
    const goalValue = parseFloat(goalCtr);
    if (goalCtr && isNaN(goalValue)) {
      setFormError('Goal CTR must be a number.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createCampaign({
        name: name.trim(),
        description: bodyCopy.trim() || undefined,
        contentType: 'cta',
        contentConfig: {
          channel,
          goalCtr: goalValue || 5,
          sends: 0,
          variantCount: 1,
          bodyCopy: bodyCopy.trim() || null,
        },
        scheduleType: 'one_time',
        scheduleRules: {
          type: 'one_time',
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
        timezone: 'America/New_York',
      });
      resetForm();
      onCreated();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to create campaign');
    } finally {
      setSubmitting(false);
    }
  }, [name, channel, goalCtr, bodyCopy, createCampaign, resetForm, onCreated]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleDismiss}>
      <View style={modal.overlay}>
        <View style={modal.container}>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={modal.title}>New Campaign</Text>

            <Text style={modal.fieldLabel}>Campaign name</Text>
            <TextInput
              style={modal.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Q1 Outbound Push"
              placeholderTextColor={C.textTertiary}
            />

            <Text style={modal.fieldLabel}>Channel</Text>
            <View style={modal.segmentRow}>
              {CHANNELS.map((c) => (
                <Pressable
                  key={c.value}
                  style={[modal.segment, channel === c.value && modal.segmentActive]}
                  onPress={() => setChannel(c.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: channel === c.value }}
                >
                  <Text style={[modal.segmentText, channel === c.value && modal.segmentTextActive]}>
                    {c.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={modal.fieldLabel}>Goal metric — target CTR %</Text>
            <TextInput
              style={modal.input}
              value={goalCtr}
              onChangeText={setGoalCtr}
              placeholder="e.g. 5"
              placeholderTextColor={C.textTertiary}
              keyboardType="decimal-pad"
            />

            <Text style={modal.fieldLabel}>Body copy</Text>
            <Text style={modal.fieldHint}>
              Phase 2 LLM will auto-generate this — paste a draft or leave blank.
            </Text>
            <TextInput
              style={[modal.input, modal.textArea]}
              value={bodyCopy}
              onChangeText={setBodyCopy}
              multiline
              numberOfLines={4}
              placeholder="Paste draft copy here (optional)"
              placeholderTextColor={C.textTertiary}
            />

            {formError ? <Text style={modal.errorText}>{formError}</Text> : null}

            <View style={modal.actions}>
              <TouchableOpacity
                style={modal.cancelBtn}
                onPress={handleDismiss}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <Text style={modal.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[modal.saveBtn, submitting && modal.saveBtnDisabled]}
                onPress={handleSave}
                disabled={submitting}
                accessibilityRole="button"
                accessibilityLabel="Save as draft"
                accessibilityState={{ busy: submitting, disabled: submitting }}
              >
                {submitting ? (
                  <ActivityIndicator color={C.white} size="small" />
                ) : (
                  <Text style={modal.saveBtnText}>Save as Draft</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const modal = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  container: {
    backgroundColor: C.surface,
    borderTopLeftRadius: radius.none,
    borderTopRightRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    maxHeight: '90%',
  },
  title: { fontSize: 20, fontWeight: '700', color: C.text, marginBottom: spacing.md },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: C.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  fieldHint: { fontSize: 12, color: C.textTertiary, marginBottom: spacing.xs },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.none,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: C.text,
    fontSize: 15,
    marginBottom: spacing.sm,
    minHeight: touchTarget.min,
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
  segmentRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    backgroundColor: C.card,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: C.primaryContainer, borderColor: C.primary },
  segmentText: { fontSize: 13, color: C.textMuted, fontWeight: '500' },
  segmentTextActive: { color: colors.coral, fontWeight: '700' },
  errorText: { color: C.error, fontSize: 13, marginBottom: spacing.sm },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
  cancelBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  cancelText: { color: C.textMuted, fontSize: 15 },
  saveBtn: {
    backgroundColor: C.primary,
    borderRadius: radius.none,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: C.white, fontSize: 15, fontWeight: '700' },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CampaignConsoleScreen() {
  const router = useRouter();
  const { campaigns, isLoading, error, loadCampaigns, updateStatus } = useCampaignStore();
  const [modalVisible, setModalVisible] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const activeCampaigns = campaigns.filter((c) => c.status === 'active');
  const testingCampaigns = activeCampaigns.filter((c) => getVariantCount(c) > 1);
  const draftCampaigns = campaigns.filter((c) => c.status === 'draft');
  const scheduledCampaigns = campaigns.filter((c) => c.status === 'scheduled');

  const handlePause = useCallback(
    async (id: string) => {
      await updateStatus(id, 'paused');
      setSnackbar('Campaign paused');
    },
    [updateStatus]
  );

  const handlePickWinner = useCallback(
    (id: string) => {
      const campaign = campaigns.find((c) => c.id === id);
      if (!campaign) return;
      const aClicks = getVariantAClicks(campaign);
      const bClicks = getVariantBClicks(campaign);
      const result = evaluateExperiment({
        controlClicks: aClicks,
        controlImpressions: Math.max(aClicks, 1),
        variantClicks: bClicks,
        variantImpressions: Math.max(bClicks, 1),
      });
      const winnerLabel = result.winner === 'variant' ? 'Variant B' : 'Variant A';
      const upliftSign = result.uplift >= 0 ? '+' : '';
      const significanceNote = result.isSignificant ? '95% confidence' : 'Not yet significant';
      const sampleNote = result.hasSufficientSample
        ? `${aClicks + bClicks} total clicks`
        : 'Sample too small (< 30 clicks per arm)';
      const body = `Variant A: ${aClicks} clicks\nVariant B: ${bClicks} clicks\n\nUplift: ${upliftSign}${result.uplift.toFixed(1)}%\nConfidence: ${significanceNote}\nSample: ${sampleNote}\n\n${
        result.isSignificant && result.hasSufficientSample
          ? `${winnerLabel} wins — set to 100% traffic?`
          : 'Insufficient data to pick a winner. Force-select anyway?'
      }`;
      Alert.alert('Pick Winner', body, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: result.isSignificant && result.hasSufficientSample ? 'Confirm' : 'Force Select',
          onPress: async () => {
            await updateStatus(id, 'active');
            setSnackbar('Winner selected');
          },
        },
      ]);
    },
    [campaigns, updateStatus]
  );

  const handleLaunch = useCallback(
    async (id: string) => {
      await updateStatus(id, 'active');
      setSnackbar('Campaign launched');
    },
    [updateStatus]
  );

  const handleEdit = useCallback(
    (id: string) => {
      router.push(`/campaign/${id}`);
    },
    [router]
  );

  const handleCancelScheduled = useCallback(
    (id: string, name: string) => {
      Alert.alert('Cancel Campaign', `Cancel "${name}"?`, [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel it',
          style: 'destructive',
          onPress: async () => {
            await updateStatus(id, 'draft');
            setSnackbar('Campaign cancelled');
          },
        },
      ]);
    },
    [updateStatus]
  );

  const handleCreated = useCallback(() => {
    setModalVisible(false);
    loadCampaigns();
    setSnackbar('Draft saved');
  }, [loadCampaigns]);

  if (isLoading && campaigns.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  if (error && campaigns.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBackOrFallback(router, '/agent/dashboard')}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>{'<'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Campaign Console</Text>
          <View style={styles.backBtn} />
        </View>

        <RouteStatePanel
          eyebrow="Load issue"
          title="Campaigns failed to load"
          body="We could not load your campaign queue. Retry to reconnect and restore the console."
          actionLabel="Retry loading campaigns"
          onAction={() => {
            void loadCampaigns();
          }}
        />
      </View>
    );
  }

  if (campaigns.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBackOrFallback(router, '/agent/dashboard')}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>{'<'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Campaign Console</Text>
          <View style={styles.backBtn} />
        </View>

        <RouteStatePanel
          eyebrow="Ready to launch"
          title="No campaigns live yet"
          body="Start with a single outbound campaign, then iterate from real performance instead of guessing."
          actionLabel="Create your first campaign"
          onAction={() => setModalVisible(true)}
        />

        <NewCampaignModal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          onCreated={handleCreated}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBackOrFallback(router, '/agent/dashboard')}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Campaign Console</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <SectionHeader title="Active" />
        {activeCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          activeCampaigns.map((c) => <ActiveCard key={c.id} campaign={c} onPause={handlePause} />)
        )}
        <View style={styles.sectionDivider} />

        <SectionHeader title="Testing" />
        {testingCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          testingCampaigns.map((c) => (
            <TestingCard key={c.id} campaign={c} onPickWinner={handlePickWinner} />
          ))
        )}
        <View style={styles.sectionDivider} />

        <SectionHeader title="Draft" />
        {draftCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          draftCampaigns.map((c) => (
            <DraftCard key={c.id} campaign={c} onLaunch={handleLaunch} onEdit={handleEdit} />
          ))
        )}
        <View style={styles.sectionDivider} />

        <SectionHeader title="Scheduled" />
        {scheduledCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          scheduledCampaigns.map((c) => (
            <ScheduledCard
              key={c.id}
              campaign={c}
              onCancel={() => handleCancelScheduled(c.id, c.name)}
            />
          ))
        )}
      </ScrollView>

      <NewCampaignModal
        visible={modalVisible}
        onDismiss={() => setModalVisible(false)}
        onCreated={handleCreated}
      />

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        accessibilityLabel="New Campaign"
        testID="campaign-console-fab"
      >
        <Text style={styles.fabText}>+ New Campaign</Text>
      </TouchableOpacity>

      {snackbar ? (
        <View style={styles.snackbar}>
          <Text style={styles.snackbarText}>{snackbar}</Text>
          <TouchableOpacity
            onPress={() => setSnackbar(null)}
            accessibilityRole="button"
            accessibilityLabel="Dismiss notification"
          >
            <Text style={styles.snackbarDismiss}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
    backgroundColor: C.primaryContainer,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.coral,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  routeStateTitle: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    color: C.text,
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
    backgroundColor: C.primary,
    borderRadius: radius.none,
    minHeight: touchTarget.min,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: { color: C.white, fontSize: 15, fontWeight: '700' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { width: 60 },
  backText: { color: C.primary, fontSize: 15 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl + 64, gap: spacing.xs },
  sectionHeader: {
    fontWeight: '700',
    color: C.onSurface,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    fontSize: 13,
  },
  sectionDivider: { height: 1, backgroundColor: C.border, marginVertical: spacing.md },
  emptyRow: {
    fontStyle: 'italic',
    color: C.textTertiary,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    fontSize: 13,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: spacing.sm,
    padding: spacing.md,
    gap: spacing.xs,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
    gap: spacing.xs,
  },
  cardTitle: { flex: 1, fontWeight: '600', fontSize: 14, color: C.text },
  channelBadge: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  channelBadgeText: { fontSize: 10, fontWeight: '700' },
  ctaChip: {
    alignSelf: 'flex-start',
    backgroundColor: C.primaryContainer,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: spacing.sm,
  },
  ctaChipText: { fontSize: 10, color: colors.coral },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  progressLabel: { color: C.textMuted, fontSize: 12 },
  progressPct: { color: C.primary, fontWeight: '600', fontSize: 12 },
  metaText: { color: C.textMuted, fontSize: 12, marginBottom: spacing.sm },
  abRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  abVariant: { flex: 1, gap: spacing.xs },
  abLabel: { color: C.textTertiary, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  abClicks: { fontWeight: '600', fontSize: 14, color: C.text, marginBottom: spacing.xs },
  abDivider: { width: 1, height: 48, backgroundColor: C.border },
  cardActions: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  actionBtn: {
    borderRadius: radius.none,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  actionBtnOutline: { borderWidth: 1, borderColor: C.border },
  actionBtnFilled: { backgroundColor: C.primary },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: C.text },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.lg,
    backgroundColor: C.primary,
    borderRadius: radius.none,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    boxShadow: '0px 2px 6px rgba(10, 10, 10, 0.12)',
    minHeight: touchTarget.min,
    justifyContent: 'center',
  },
  fabText: { color: C.white, fontSize: 14, fontWeight: '700' },
  snackbar: {
    position: 'absolute',
    bottom: spacing.xxl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: C.surface,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  snackbarText: { color: C.text, fontSize: 14, flex: 1 },
  snackbarDismiss: { color: colors.coral, fontSize: 16, marginLeft: spacing.sm },
});
