import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, Clipboard } from 'react-native';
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
  RadioButton,
  Snackbar,
  Switch,
  Text,
  TextInput,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';
import { useSignatureVariantsStore } from '../../lib/stores/signature-variants';
import type { VariantType, CtaType, CreateVariantInput } from '../../lib/stores/signature-variants';
import { useLinkTrackingStore } from '../../lib/stores/link-tracking';
import { useSignatureStore } from '../../lib/stores/signatures';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

// ─── Constants ───────────────────────────────────────────────────────────────

const WORKER_BASE_URL = process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL ?? 'https://email-siggy.spencer-1d4.workers.dev';

const VARIANT_TYPES: { value: VariantType; label: string }[] = [
  { value: 'outbound', label: 'Outbound' },
  { value: 'support', label: 'Support' },
  { value: 'investor', label: 'Investor' },
  { value: 'recruiting', label: 'Recruiting' },
  { value: 'custom', label: 'Custom' },
];

const CTA_TYPES: { value: CtaType; label: string; icon: string }[] = [
  { value: 'book_call', label: 'Book a Call', icon: 'calendar-check-outline' },
  { value: 'case_study', label: 'Case Study', icon: 'file-document-outline' },
  { value: 'download', label: 'Download', icon: 'download-outline' },
  { value: 'waitlist', label: 'Waitlist', icon: 'format-list-bulleted' },
  { value: 'follow', label: 'Follow', icon: 'account-plus-outline' },
  { value: 'custom', label: 'Custom', icon: 'link-variant' },
];

const VARIANT_TYPE_COLORS: Record<VariantType, string> = {
  outbound: appTheme.colors.primary,
  support: appTheme.colors.success,
  investor: appTheme.colors.tertiary,
  recruiting: appTheme.colors.accent,
  custom: appTheme.colors.secondary,
};

// ─── Tracking link helper ────────────────────────────────────────────────────

function buildTrackingLink(slug: string | null): string | null {
  if (!slug) return null;
  return `${WORKER_BASE_URL}/s/${slug}`;
}

// ─── CTA type helpers ─────────────────────────────────────────────────────────

function getCtaIcon(type: CtaType | null): string {
  return CTA_TYPES.find((c) => c.value === type)?.icon ?? 'link-variant';
}

function getCtaLabel(type: CtaType | null, customLabel: string | null): string {
  if (customLabel) return customLabel;
  return CTA_TYPES.find((c) => c.value === type)?.label ?? 'CTA';
}

// ─── Create Variant Form ─────────────────────────────────────────────────────

interface CreateVariantFormProps {
  visible: boolean;
  onDismiss: () => void;
  onCreated: () => void;
}

function CreateVariantForm({ visible, onDismiss, onCreated }: CreateVariantFormProps) {
  const { signatures, loadSignatures } = useSignatureStore();
  const { createVariant } = useSignatureVariantsStore();

  const [selectedSignatureId, setSelectedSignatureId] = useState('');
  const [variantType, setVariantType] = useState<VariantType>('outbound');
  const [variantName, setVariantName] = useState('');
  const [ctaType, setCtaType] = useState<CtaType>('book_call');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaDestinationUrl, setCtaDestinationUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      loadSignatures();
    }
  }, [visible, loadSignatures]);

  useEffect(() => {
    if (signatures.length > 0 && !selectedSignatureId) {
      setSelectedSignatureId(signatures[0].id);
    }
  }, [signatures, selectedSignatureId]);

  const resetForm = useCallback(() => {
    setSelectedSignatureId(signatures[0]?.id ?? '');
    setVariantType('outbound');
    setVariantName('');
    setCtaType('book_call');
    setCtaLabel('');
    setCtaDestinationUrl('');
    setFormError(null);
  }, [signatures]);

  const handleDismiss = useCallback(() => {
    resetForm();
    onDismiss();
  }, [resetForm, onDismiss]);

  const handleSubmit = useCallback(async () => {
    if (!selectedSignatureId) {
      setFormError('Select a signature first.');
      return;
    }
    if (!variantName.trim()) {
      setFormError('Variant name is required.');
      return;
    }
    if (!ctaDestinationUrl.trim()) {
      setFormError('CTA destination URL is required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const trackingSlug = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

      const input: CreateVariantInput = {
        userId: '',
        signatureId: selectedSignatureId,
        name: variantName.trim(),
        variantType,
        html: '',
        ctaType,
        ctaLabel: ctaLabel.trim() || null,
        ctaDestinationUrl: ctaDestinationUrl.trim(),
        trackingSlug,
        isActive: true,
        isControl: false,
        weight: 50,
      };

      await createVariant(input);
      resetForm();
      onCreated();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create variant';
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }, [
    selectedSignatureId,
    variantName,
    ctaType,
    ctaLabel,
    ctaDestinationUrl,
    variantType,
    createVariant,
    resetForm,
    onCreated,
  ]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={handleDismiss}
        contentContainerStyle={styles.modalContainer}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text variant="titleLarge" style={styles.modalTitle}>
            Create Variant
          </Text>

          {/* Signature picker */}
          <Text variant="labelLarge" style={styles.fieldLabel}>
            Signature
          </Text>
          {signatures.length === 0 ? (
            <Text variant="bodySmall" style={styles.hint}>
              No signatures found. Create one first.
            </Text>
          ) : (
            <RadioButton.Group value={selectedSignatureId} onValueChange={setSelectedSignatureId}>
              {signatures.map((sig) => (
                <RadioButton.Item
                  key={sig.id}
                  label={sig.name}
                  value={sig.id}
                  style={styles.radioItem}
                />
              ))}
            </RadioButton.Group>
          )}

          <Divider style={styles.formDivider} />

          {/* Variant name */}
          <TextInput
            label="Variant name"
            value={variantName}
            onChangeText={setVariantName}
            mode="outlined"
            style={styles.input}
            placeholder="e.g. Outbound v2 — Book a Call"
          />

          {/* Variant type */}
          <Text variant="labelLarge" style={styles.fieldLabel}>
            Variant type
          </Text>
          <View style={styles.chipRow}>
            {VARIANT_TYPES.map((vt) => (
              <Chip
                key={vt.value}
                selected={variantType === vt.value}
                onPress={() => setVariantType(vt.value)}
                style={styles.chip}
              >
                {vt.label}
              </Chip>
            ))}
          </View>

          <Divider style={styles.formDivider} />

          {/* CTA type */}
          <Text variant="labelLarge" style={styles.fieldLabel}>
            CTA type
          </Text>
          <View style={styles.chipRow}>
            {CTA_TYPES.map((ct) => (
              <Chip
                key={ct.value}
                selected={ctaType === ct.value}
                onPress={() => setCtaType(ct.value)}
                style={styles.chip}
              >
                {ct.label}
              </Chip>
            ))}
          </View>

          {/* CTA label */}
          <TextInput
            label="CTA label (optional)"
            value={ctaLabel}
            onChangeText={setCtaLabel}
            mode="outlined"
            style={styles.input}
            placeholder="e.g. Book a 30-min call"
          />

          {/* CTA destination */}
          <TextInput
            label="CTA destination URL"
            value={ctaDestinationUrl}
            onChangeText={setCtaDestinationUrl}
            mode="outlined"
            style={styles.input}
            placeholder="https://cal.com/yourname"
            keyboardType="url"
            autoCapitalize="none"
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
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting || signatures.length === 0}
            >
              Create Variant
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function SignatureLabScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { variants, isLoading, loadVariants, toggleVariant, deleteVariant } =
    useSignatureVariantsStore();
  const { clicks, loadClicksForVariant } = useLinkTrackingStore();
  const [modalVisible, setModalVisible] = useState(false);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadVariants('');
  }, [loadVariants]);

  // Load click counts for all variants
  useEffect(() => {
    variants.forEach((v) => {
      if (v.id && !clicks[v.id]) {
        loadClicksForVariant(v.id).catch(() => {});
      }
    });
  }, [variants, clicks, loadClicksForVariant]);

  const handleCopyLink = useCallback((slug: string | null) => {
    const link = buildTrackingLink(slug);
    if (!link) {
      setSnackbar('No tracking link available');
      return;
    }
    Clipboard.setString(link);
    setSnackbar('Tracking link copied');
  }, []);

  const handleDelete = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Variant', `Delete "${name}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteVariant(id);
            setSnackbar('Variant deleted');
          },
        },
      ]);
    },
    [deleteVariant]
  );

  const handleToggle = useCallback(
    async (id: string, currentActive: boolean) => {
      await toggleVariant(id, !currentActive);
    },
    [toggleVariant]
  );

  const handleCreated = useCallback(() => {
    setModalVisible(false);
    loadVariants('');
    setSnackbar('Variant created');
  }, [loadVariants]);

  if (isLoading && variants.length === 0) {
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
        <Appbar.Content title="Signature Lab" />
      </Appbar.Header>

      <FlatList
        data={variants}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          variants.length === 0 && styles.emptyListContent,
        ]}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text variant="titleMedium" style={styles.emptyTitle}>
              No variants yet
            </Text>
            <Text variant="bodyMedium" style={styles.emptySubtitle}>
              Create your first tracked signature variant
            </Text>
            <Button
              mode="contained"
              onPress={() => setModalVisible(true)}
              style={styles.emptyButton}
            >
              Create Variant
            </Button>
          </View>
        }
        renderItem={({ item }) => {
          const clickData = clicks[item.id];
          const clickCount = clickData?.count ?? 0;
          // CTR: clicks / impressions — using 1 as impressions placeholder
          const impressions = 1;
          const ctrPct = ((clickCount / impressions) * 100).toFixed(1);
          const trackingLink = buildTrackingLink(item.trackingSlug);
          const badgeColor = VARIANT_TYPE_COLORS[item.variantType] ?? appTheme.colors.secondary;
          // Weight bar: item.weight is 0–100
          const weightProgress = Math.min(Math.max((item.weight ?? 50) / 100, 0), 1);

          return (
            <Card mode="outlined" style={styles.card}>
              <Card.Content>
                {/* Header row */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardTitleRow}>
                    <Text variant="titleSmall" style={styles.cardTitle} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Chip
                      compact
                      style={[styles.typeBadge, { backgroundColor: badgeColor + '22' }]}
                      textStyle={{ color: badgeColor, fontSize: 10 }}
                    >
                      {item.variantType}
                    </Chip>
                    {item.isControl && (
                      <Chip
                        compact
                        style={styles.controlBadge}
                        textStyle={styles.controlBadgeText}
                      >
                        Control
                      </Chip>
                    )}
                  </View>

                  {/* Active toggle */}
                  <Switch
                    value={item.isActive}
                    onValueChange={() => handleToggle(item.id, item.isActive)}
                    color={theme.colors.primary}
                  />
                </View>

                {/* CTA preview chip */}
                {item.ctaType && (
                  <View style={styles.ctaPreviewRow}>
                    <Chip
                      compact
                      icon={getCtaIcon(item.ctaType)}
                      style={styles.ctaPreviewChip}
                      textStyle={styles.ctaPreviewText}
                    >
                      {getCtaLabel(item.ctaType, item.ctaLabel)}
                    </Chip>
                  </View>
                )}

                {/* Weight bar */}
                <View style={styles.weightRow}>
                  <Text variant="bodySmall" style={styles.weightLabel}>
                    {item.weight ?? 50}% traffic
                  </Text>
                </View>
                <ProgressBar
                  progress={weightProgress}
                  color={badgeColor}
                  style={styles.weightBar}
                />

                {/* Stats row: click count + CTR */}
                <View style={styles.statsRow}>
                  <Text variant="bodySmall" style={styles.clickCount}>
                    {clickCount} click{clickCount !== 1 ? 's' : ''}
                  </Text>
                  <Text variant="bodySmall" style={styles.ctrText}>
                    CTR {ctrPct}%
                  </Text>
                  {!item.isActive && (
                    <Text variant="bodySmall" style={styles.inactiveLabel}>
                      Inactive
                    </Text>
                  )}
                </View>

                {/* Tracking URL row */}
                {trackingLink && (
                  <View style={styles.trackingRow}>
                    <Text
                      variant="bodySmall"
                      style={styles.trackingUrl}
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {trackingLink}
                    </Text>
                    <Button
                      compact
                      icon="content-copy"
                      onPress={() => handleCopyLink(item.trackingSlug)}
                      style={styles.copyButton}
                      contentStyle={styles.copyButtonContent}
                    >
                      Copy
                    </Button>
                  </View>
                )}

                <Divider style={styles.cardDivider} />

                {/* Action buttons */}
                <View style={styles.cardActions}>
                  <Button
                    compact
                    icon="delete-outline"
                    textColor={theme.colors.error}
                    onPress={() => handleDelete(item.id, item.name)}
                    style={styles.actionButton}
                  >
                    Delete
                  </Button>
                </View>
              </Card.Content>
            </Card>
          );
        }}
      />

      <CreateVariantForm
        visible={modalVisible}
        onDismiss={() => setModalVisible(false)}
        onCreated={handleCreated}
      />

      {variants.length > 0 && (
        <FAB
          icon="plus"
          style={styles.fab}
          onPress={() => setModalVisible(true)}
          label="Create Variant"
        />
      )}

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: spacing.md, paddingBottom: spacing.xxl + 64 },
  emptyListContent: { flex: 1 },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  cardTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginRight: spacing.sm,
  },
  cardTitle: { flex: 1 },
  typeBadge: { alignSelf: 'flex-start' },
  // Control badge
  controlBadge: {
    alignSelf: 'flex-start',
    backgroundColor: appTheme.colors.successLight,
  },
  controlBadgeText: {
    color: appTheme.colors.successDark,
    fontSize: 10,
    fontWeight: '700',
  },
  // CTA preview
  ctaPreviewRow: { marginBottom: spacing.xs },
  ctaPreviewChip: {
    alignSelf: 'flex-start',
    backgroundColor: appTheme.colors.primaryContainer,
  },
  ctaPreviewText: { color: appTheme.colors.primary, fontSize: 11 },
  // Weight bar
  weightRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  weightLabel: { color: appTheme.colors.textSecondary, fontSize: 11 },
  weightBar: {
    borderRadius: borderRadius.sm,
    height: 5,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  clickCount: { color: appTheme.colors.primary, fontWeight: '600' },
  ctrText: { color: appTheme.colors.success, fontWeight: '600' },
  inactiveLabel: { color: appTheme.colors.error, fontSize: 11 },
  // Tracking URL
  trackingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  trackingUrl: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 10,
    color: appTheme.colors.textTertiary,
  },
  copyButton: { borderRadius: borderRadius.sm },
  copyButtonContent: { paddingHorizontal: 0 },
  cardDivider: { marginVertical: spacing.sm },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionButton: { borderRadius: borderRadius.sm },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },
  // Empty state
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: { textAlign: 'center' },
  emptySubtitle: {
    textAlign: 'center',
    color: appTheme.colors.textSecondary,
  },
  emptyButton: { marginTop: spacing.sm },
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
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
    color: appTheme.colors.onSurface,
  },
  radioItem: { paddingVertical: 0 },
  formDivider: { marginVertical: spacing.md },
  input: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: {},
  errorText: { color: appTheme.colors.error, marginBottom: spacing.sm },
  hint: { color: appTheme.colors.textSecondary, marginBottom: spacing.sm },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingBottom: spacing.md,
  },
});
