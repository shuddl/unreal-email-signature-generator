import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { evaluateExperiment } from '../../lib/agent/ab-testing';
import {
  Appbar,
  Button,
  Card,
  Chip,
  Divider,
  FAB,
  Modal,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
  TextInput,
  SegmentedButtons,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import type { CampaignRecord, CampaignStatus } from '../../lib/types/campaign';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

// ─── Channel config ───────────────────────────────────────────────────────────

type Channel = 'email' | 'x' | 'linkedin';

interface ChannelOption {
  value: Channel;
  label: string;
  icon: string;
  color: string;
}

const CHANNELS: ChannelOption[] = [
  { value: 'email', label: 'Email', icon: 'email-outline', color: appTheme.colors.primary },
  { value: 'x', label: 'X Thread', icon: 'twitter', color: '#000000' },
  { value: 'linkedin', label: 'LinkedIn', icon: 'linkedin', color: '#0077B5' },
];

const CHANNEL_LABELS: Record<Channel, string> = {
  email: 'Email',
  x: 'X Thread',
  linkedin: 'LinkedIn',
};

const CHANNEL_COLORS: Record<Channel, string> = {
  email: appTheme.colors.primary,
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

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return (
    <Text variant="titleSmall" style={styles.sectionHeader}>
      {title}
    </Text>
  );
}

// ─── Empty row ────────────────────────────────────────────────────────────────

function EmptyRow() {
  return (
    <Text variant="bodySmall" style={styles.emptyRow}>
      None yet
    </Text>
  );
}

// ─── Active card ──────────────────────────────────────────────────────────────

interface ActiveCardProps {
  campaign: CampaignRecord;
  onPause: (id: string) => void;
}

function ActiveCard({ campaign, onPause }: ActiveCardProps) {
  const channel = getChannel(campaign);
  const goal = getGoal(campaign);
  const sends = getSends(campaign);
  const ctaVariant = getCtaVariant(campaign);
  const progress = goal > 0 ? Math.min(sends / goal, 1) : 0;
  const channelColor = CHANNEL_COLORS[channel];

  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content>
        <View style={styles.cardHeaderRow}>
          <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
            {campaign.name}
          </Text>
          <Chip
            compact
            style={[styles.channelBadge, { backgroundColor: channelColor + '18' }]}
            textStyle={{ color: channelColor, fontSize: 10, fontWeight: '600' }}
          >
            {CHANNEL_LABELS[channel]}
          </Chip>
        </View>

        {ctaVariant && (
          <Chip compact style={styles.ctaChip} textStyle={styles.ctaChipText}>
            {ctaVariant}
          </Chip>
        )}

        <View style={styles.progressRow}>
          <Text variant="bodySmall" style={styles.progressLabel}>
            {sends} / {goal} sends
          </Text>
          <Text variant="bodySmall" style={styles.progressPct}>
            {goal > 0 ? `${Math.round(progress * 100)}%` : '0%'}
          </Text>
        </View>
        <ProgressBar
          progress={progress}
          color={appTheme.colors.primary}
          style={styles.progressBar}
        />

        <View style={styles.cardActions}>
          <Button
            compact
            mode="outlined"
            icon="pause-circle-outline"
            onPress={() => onPause(campaign.id)}
            style={styles.actionButton}
            textColor={appTheme.colors.warning}
          >
            Pause
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

// ─── Testing card (A/B) ───────────────────────────────────────────────────────

interface TestingCardProps {
  campaign: CampaignRecord;
  onPickWinner: (id: string) => void;
}

function TestingCard({ campaign, onPickWinner }: TestingCardProps) {
  const aClicks = getVariantAClicks(campaign);
  const bClicks = getVariantBClicks(campaign);
  const total = aClicks + bClicks;

  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content>
        <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
          {campaign.name}
        </Text>

        <View style={styles.abRow}>
          <View style={styles.abVariant}>
            <Text variant="labelSmall" style={styles.abLabel}>
              Variant A
            </Text>
            <Text variant="bodyMedium" style={styles.abClicks}>
              {aClicks} clicks
            </Text>
            <ProgressBar
              progress={total > 0 ? aClicks / total : 0.5}
              color={appTheme.colors.primary}
              style={styles.abBar}
            />
          </View>

          <View style={styles.abDivider} />

          <View style={styles.abVariant}>
            <Text variant="labelSmall" style={styles.abLabel}>
              Variant B
            </Text>
            <Text variant="bodyMedium" style={styles.abClicks}>
              {bClicks} clicks
            </Text>
            <ProgressBar
              progress={total > 0 ? bClicks / total : 0.5}
              color={appTheme.colors.accent}
              style={styles.abBar}
            />
          </View>
        </View>

        <View style={styles.cardActions}>
          <Button
            compact
            mode="contained"
            icon="trophy-outline"
            onPress={() => onPickWinner(campaign.id)}
            style={styles.actionButton}
          >
            Pick Winner
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

// ─── Draft card ───────────────────────────────────────────────────────────────

interface DraftCardProps {
  campaign: CampaignRecord;
  onLaunch: (id: string) => void;
  onEdit: (id: string) => void;
}

function DraftCard({ campaign, onLaunch, onEdit }: DraftCardProps) {
  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content>
        <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
          {campaign.name}
        </Text>
        <Text variant="bodySmall" style={styles.metaText}>
          Created {formatCreatedDate(campaign.createdAt)}
        </Text>

        <View style={styles.cardActions}>
          <Button
            compact
            mode="contained"
            icon="rocket-launch-outline"
            onPress={() => onLaunch(campaign.id)}
            style={styles.actionButton}
          >
            Launch
          </Button>
          <Button
            compact
            mode="outlined"
            icon="pencil-outline"
            onPress={() => onEdit(campaign.id)}
            style={styles.actionButton}
          >
            Edit
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

// ─── Scheduled card ───────────────────────────────────────────────────────────

interface ScheduledCardProps {
  campaign: CampaignRecord;
  onCancel: (id: string) => void;
}

function ScheduledCard({ campaign, onCancel }: ScheduledCardProps) {
  return (
    <Card mode="outlined" style={styles.card}>
      <Card.Content>
        <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
          {campaign.name}
        </Text>
        <Text variant="bodySmall" style={styles.metaText}>
          Scheduled for {getScheduledDate(campaign)}
        </Text>

        <View style={styles.cardActions}>
          <Button
            compact
            mode="outlined"
            icon="cancel"
            onPress={() => onCancel(campaign.id)}
            style={styles.actionButton}
            textColor={appTheme.colors.error}
          >
            Cancel
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
}

// ─── New Campaign Modal ───────────────────────────────────────────────────────

interface NewCampaignModalProps {
  visible: boolean;
  onDismiss: () => void;
  onCreated: () => void;
}

function NewCampaignModal({ visible, onDismiss, onCreated }: NewCampaignModalProps) {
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
      const message = err instanceof Error ? err.message : 'Failed to create campaign';
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }, [name, channel, goalCtr, bodyCopy, createCampaign, resetForm, onCreated]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleDismiss}
        contentContainerStyle={styles.modalContainer}
      >
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text variant="titleLarge" style={styles.modalTitle}>
            New Campaign
          </Text>

          <TextInput
            label="Campaign name"
            value={name}
            onChangeText={setName}
            mode="outlined"
            style={styles.input}
            placeholder="e.g. Q1 Outbound Push"
          />

          <Text variant="labelLarge" style={styles.fieldLabel}>
            Channel
          </Text>
          <SegmentedButtons
            value={channel}
            onValueChange={(v) => setChannel(v as Channel)}
            buttons={CHANNELS.map((c) => ({ value: c.value, label: c.label }))}
            style={styles.segmented}
          />

          <TextInput
            label="Goal metric — target CTR %"
            value={goalCtr}
            onChangeText={setGoalCtr}
            mode="outlined"
            style={styles.input}
            placeholder="e.g. 5"
            keyboardType="decimal-pad"
          />

          <Text variant="labelLarge" style={styles.fieldLabel}>
            Body copy
          </Text>
          <Text variant="bodySmall" style={styles.fieldHint}>
            Phase 2 LLM will auto-generate this — paste a draft or leave blank.
          </Text>
          <TextInput
            value={bodyCopy}
            onChangeText={setBodyCopy}
            mode="outlined"
            multiline
            numberOfLines={4}
            style={[styles.input, styles.textArea]}
            placeholder="Paste draft copy here (optional)"
          />

          {formError && (
            <Text variant="bodySmall" style={styles.errorText}>
              {formError}
            </Text>
          )}

          <View style={styles.modalActions}>
            <Button onPress={handleDismiss} disabled={submitting}>
              Cancel
            </Button>
            <Button
              mode="contained"
              onPress={handleSave}
              loading={submitting}
              disabled={submitting}
            >
              Save as Draft
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function CampaignConsoleScreen() {
  const router = useRouter();
  const { campaigns, isLoading, loadCampaigns, updateStatus } = useCampaignStore();
  const [modalVisible, setModalVisible] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // ─── Derived sections ────────────────────────────────────────────────────

  const activeCampaigns = campaigns.filter((c) => c.status === 'active');
  const testingCampaigns = activeCampaigns.filter((c) => getVariantCount(c) > 1);
  const draftCampaigns = campaigns.filter((c) => c.status === 'draft');
  const scheduledCampaigns = campaigns.filter((c) => c.status === 'scheduled');

  // ─── Handlers ────────────────────────────────────────────────────────────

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

      // Evaluate the A/B result using real click data from contentConfig
      const result = evaluateExperiment({
        controlClicks: aClicks,
        controlImpressions: Math.max(aClicks, 1),
        variantClicks: bClicks,
        variantImpressions: Math.max(bClicks, 1),
      });

      const winnerLabel = result.winner === 'variant' ? 'Variant B' : 'Variant A';
      const upliftSign = result.uplift >= 0 ? '+' : '';
      const significanceNote = result.isSignificant
        ? '95% confidence'
        : 'Not yet significant';
      const sampleNote = result.hasSufficientSample
        ? `${aClicks + bClicks} total clicks`
        : 'Sample too small (< 30 clicks per arm)';

      const body =
        `Variant A: ${aClicks} clicks\n` +
        `Variant B: ${bClicks} clicks\n\n` +
        `Uplift: ${upliftSign}${result.uplift.toFixed(1)}%\n` +
        `Confidence: ${significanceNote}\n` +
        `Sample: ${sampleNote}\n\n` +
        (result.isSignificant && result.hasSufficientSample
          ? `${winnerLabel} wins — set to 100% traffic?`
          : 'Insufficient data to pick a winner. Force-select anyway?');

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
      router.push(`/campaign/${id}` as any);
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

  // ─── Loading state ────────────────────────────────────────────────────────

  if (isLoading && campaigns.length === 0) {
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
        <Appbar.Content title="Campaign Console" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* ── Active ── */}
        <SectionHeader title="Active" />
        {activeCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          activeCampaigns.map((c) => (
            <ActiveCard key={c.id} campaign={c} onPause={handlePause} />
          ))
        )}

        <Divider style={styles.sectionDivider} />

        {/* ── Testing (A/B) ── */}
        <SectionHeader title="Testing" />
        {testingCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          testingCampaigns.map((c) => (
            <TestingCard key={c.id} campaign={c} onPickWinner={handlePickWinner} />
          ))
        )}

        <Divider style={styles.sectionDivider} />

        {/* ── Draft ── */}
        <SectionHeader title="Draft" />
        {draftCampaigns.length === 0 ? (
          <EmptyRow />
        ) : (
          draftCampaigns.map((c) => (
            <DraftCard
              key={c.id}
              campaign={c}
              onLaunch={handleLaunch}
              onEdit={handleEdit}
            />
          ))
        )}

        <Divider style={styles.sectionDivider} />

        {/* ── Scheduled ── */}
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

      <FAB
        icon="plus"
        style={styles.fab}
        label="New Campaign"
        onPress={() => setModalVisible(true)}
      />

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl + 64,
    gap: spacing.xs,
  },

  // Section
  sectionHeader: {
    fontWeight: '700',
    color: appTheme.colors.onSurface,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionDivider: { marginVertical: spacing.md },
  emptyRow: {
    fontStyle: 'italic',
    color: appTheme.colors.textTertiary,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },

  // Cards
  card: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
    gap: spacing.xs,
  },
  cardTitle: { flex: 1, fontWeight: '600' },
  channelBadge: { alignSelf: 'flex-start' },
  ctaChip: {
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
    backgroundColor: appTheme.colors.primaryContainer,
  },
  ctaChipText: { fontSize: 10, color: appTheme.colors.primary },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  progressLabel: { color: appTheme.colors.textSecondary },
  progressPct: { color: appTheme.colors.primary, fontWeight: '600' },
  progressBar: { borderRadius: borderRadius.sm, height: 6, marginBottom: spacing.sm },
  metaText: { color: appTheme.colors.textSecondary, marginBottom: spacing.sm },

  // A/B test
  abRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
  abVariant: { flex: 1 },
  abLabel: { color: appTheme.colors.textTertiary, marginBottom: 2 },
  abClicks: { fontWeight: '600', marginBottom: spacing.xs },
  abBar: { borderRadius: borderRadius.sm, height: 6 },
  abDivider: { width: 1, height: 48, backgroundColor: appTheme.colors.border },

  // Actions
  cardActions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  actionButton: { borderRadius: borderRadius.sm },

  // FAB
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },

  // Modal
  modalContainer: {
    margin: spacing.md,
    backgroundColor: 'white',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    maxHeight: '90%',
  },
  modalTitle: { marginBottom: spacing.md },
  fieldLabel: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    color: appTheme.colors.onSurface,
  },
  fieldHint: {
    color: appTheme.colors.textTertiary,
    marginBottom: spacing.xs,
    fontSize: 12,
  },
  input: { marginBottom: spacing.sm },
  textArea: { minHeight: 96 },
  segmented: { marginBottom: spacing.md },
  errorText: { color: appTheme.colors.error, marginBottom: spacing.sm },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
});
