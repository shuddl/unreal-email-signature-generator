import { useCallback, useEffect, useState } from 'react';
import {
  View,
  FlatList,
  Alert,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../../lib/stores/banners';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Divider } from '../../../components/ui/Divider';
import { Card } from '../../../components/ui/Card';
import { Text } from '../../../components/ui/Text';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { EmptyState } from '../../../components/ui/EmptyState';
import { colors, spacing } from '../../../lib/constants/design';
import type { BannerRecord, BannerCopyVariant, BannerCopyStyle } from '../../../lib/types/banner';
import { COPY_STYLES } from '../../../lib/types/banner';

// ─── AI Copy Bottom Sheet ─────────────────────────────────────────────────────

interface CopySheetProps {
  banner: BannerRecord;
  onClose: () => void;
}

function AICopySheet({ banner, onClose }: CopySheetProps) {
  const { generateCopy, saveCopyVariant, isCopyGenerating } = useBannerStore();

  const [goal, setGoal] = useState('');
  const [audience, setAudience] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<BannerCopyStyle>('benefit');
  const [variants, setVariants] = useState<BannerCopyVariant[]>(banner.copyVariants ?? []);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleGenerate = useCallback(async () => {
    if (!goal.trim()) {
      Alert.alert('Goal Required', 'Please describe what you want your banner to achieve.');
      return;
    }
    if (!audience.trim()) {
      Alert.alert('Audience Required', 'Please describe who will see this banner.');
      return;
    }
    try {
      const generated = await generateCopy(banner.id, goal.trim(), audience.trim(), selectedStyle);
      setVariants(generated);
      setSelectedVariantIdx(null);
    } catch {
      Alert.alert('Error', 'Failed to generate copy. Please try again.');
    }
  }, [banner.id, goal, audience, selectedStyle, generateCopy]);

  const handleApply = useCallback(async () => {
    if (selectedVariantIdx === null || !variants[selectedVariantIdx]) return;
    setIsSaving(true);
    try {
      await saveCopyVariant(banner.id, variants[selectedVariantIdx]);
      Alert.alert('Applied', 'Copy variant applied to your banner.');
      onClose();
    } catch {
      Alert.alert('Error', 'Failed to save copy variant. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [banner.id, selectedVariantIdx, variants, saveCopyVariant, onClose]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.sheetOverlay}
    >
      <TouchableOpacity
        style={styles.sheetBackdrop}
        onPress={onClose}
        activeOpacity={1}
        testID="sheet-backdrop"
      />
      <View style={styles.sheet}>
        {/* Header */}
        <View style={styles.sheetHeader}>
          <Text variant="title">AI Banner Copy</Text>
          <Pressable onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text variant="caption" color={colors.fgSecondary}>
              Cancel
            </Text>
          </Pressable>
        </View>

        <Divider />

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Inputs */}
          <Input
            label="Goal"
            placeholder="e.g. Drive signups for our free trial"
            value={goal}
            onChangeText={setGoal}
            returnKeyType="next"
            testID="copy-goal-input"
          />
          <Input
            label="Audience"
            placeholder="e.g. SaaS founders and startup CTOs"
            value={audience}
            onChangeText={setAudience}
            returnKeyType="done"
            testID="copy-audience-input"
          />

          {/* Style Selector */}
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            Copy Style
          </Text>
          <View style={styles.styleGrid}>
            {COPY_STYLES.map((s) => (
              <Pressable
                key={s.value}
                onPress={() => setSelectedStyle(s.value)}
                style={[
                  styles.styleChip,
                  selectedStyle === s.value && styles.styleChipSelected,
                ]}
                testID={`style-chip-${s.value}`}
              >
                <Text
                  variant="caption"
                  color={selectedStyle === s.value ? colors.white : colors.fg}
                >
                  {s.label}
                </Text>
              </Pressable>
            ))}
          </View>
          {selectedStyle && (
            <Text variant="caption" color={colors.fgSecondary} style={styles.styleDesc}>
              {COPY_STYLES.find((s) => s.value === selectedStyle)?.description}
            </Text>
          )}

          {/* Generate Button */}
          <View style={styles.buttonRow}>
            <Button
              label={isCopyGenerating ? 'Generating…' : 'Generate Copy'}
              onPress={handleGenerate}
              disabled={isCopyGenerating}
              mode="primary"
              testID="generate-copy-btn"
            />
          </View>

          {/* Variants */}
          {variants.length > 0 && (
            <>
              <Divider style={styles.divider} />
              <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
                Select a Variant
              </Text>
              {variants.map((v, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => setSelectedVariantIdx(idx)}
                  testID={`variant-card-${idx}`}
                >
                  <Card
                    highlighted={selectedVariantIdx === idx}
                    padding={spacing.md}
                    style={styles.variantCard}
                  >
                    <Text variant="title">{v.headline}</Text>
                    <Text variant="body" color={colors.fgSecondary} style={styles.variantSubtext}>
                      {v.subtext}
                    </Text>
                    <View style={styles.ctaBadge}>
                      <Text variant="caption" color={colors.coral}>
                        {v.cta}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              ))}

              {/* Apply Button */}
              <View style={styles.buttonRow}>
                <Button
                  label={isSaving ? 'Saving…' : 'Apply Selected Variant'}
                  onPress={handleApply}
                  disabled={selectedVariantIdx === null || isSaving}
                  mode="primary"
                  testID="apply-copy-btn"
                />
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Banner Card ──────────────────────────────────────────────────────────────

interface BannerCardProps {
  item: BannerRecord;
  onPress: (id: string) => void;
  onLongPress: (id: string, prompt: string) => void;
  onCopyPress: (banner: BannerRecord) => void;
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
    <View style={styles.centered}>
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
        <Button label={actionLabel} onPress={onAction} mode="primary" />
      </View>
    </View>
  );
}

function BannerCard({ item, onPress, onLongPress, onCopyPress }: BannerCardProps) {
  const hasCopy = !!(item.copyHeadline || item.copySubtext || item.copyCta);

  return (
    <Card
      onPress={() => onPress(item.id)}
      onLongPress={() => onLongPress(item.id, item.prompt)}
      padding={spacing.md}
      style={styles.bannerCard}
      accessible
      accessibilityRole="button"
      accessibilityLabel={item.prompt}
    >
      <Text variant="title" numberOfLines={1}>
        {item.prompt}
      </Text>
      <Text variant="caption" color={colors.fgSecondary} style={styles.dimText}>
        {item.dimensions.replace('x', ' × ')}
      </Text>
      <Text variant="caption" color={colors.fgSecondary} style={styles.statsText}>
        {item.impressions} VIEWS · {item.clicks} CLICKS
      </Text>

      {/* Applied copy preview */}
      {hasCopy && (
        <View style={styles.copyPreview}>
          {item.copyHeadline ? (
            <Text variant="body" style={styles.copyHeadlineText} numberOfLines={1}>
              {item.copyHeadline}
            </Text>
          ) : null}
          {item.copyCta ? (
            <Text variant="caption" color={colors.coral} style={styles.copyCtaText}>
              {item.copyCta}
            </Text>
          ) : null}
        </View>
      )}

      {/* AI Copy action row */}
      <View style={styles.copyRow}>
        <Pressable
          onPress={() => onCopyPress(item)}
          style={({ pressed }) => [styles.copyChip, pressed && styles.copyChipPressed]}
          testID={`ai-copy-chip-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={hasCopy ? 'Edit AI copy' : 'Generate AI copy'}
        >
          <Text variant="caption" color={hasCopy ? colors.coral : colors.fgSecondary}>
            {hasCopy ? '✦ EDIT COPY' : '✦ AI COPY'}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function BannersScreen() {
  const router = useRouter();
  const { banners, isLoading, error, loadBanners, deleteBanner } = useBannerStore();
  const [refreshing, setRefreshing] = useState(false);
  const [copySheetBanner, setCopySheetBanner] = useState<BannerRecord | null>(null);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBanners();
    setRefreshing(false);
  }, [loadBanners]);

  const handleCreate = useCallback(() => {
    router.push('/banner/create');
  }, [router]);

  const handlePress = useCallback(
    (id: string) => {
      router.push(`/banner/${id}`);
    },
    [router]
  );

  const handleDelete = useCallback(
    (id: string, prompt: string) => {
      Alert.alert('Delete Banner', `Delete "${prompt.slice(0, 40)}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteBanner(id) },
      ]);
    },
    [deleteBanner]
  );

  const handleCopyPress = useCallback((banner: BannerRecord) => {
    setCopySheetBanner(banner);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: BannerRecord }) => (
      <BannerCard
        item={item}
        onPress={handlePress}
        onLongPress={handleDelete}
        onCopyPress={handleCopyPress}
      />
    ),
    [handlePress, handleDelete, handleCopyPress]
  );

  const renderSeparator = useCallback(() => <Divider />, []);

  if (isLoading && banners.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']} testID="banners-loading">
        <ScreenHeader title="BANNERS" action={{ label: 'NEW', onPress: handleCreate }} />
        <Divider />
        <View style={styles.centered}>
          <Text variant="caption" color={colors.fgSecondary}>
            LOADING BANNERS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && banners.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="BANNERS" action={{ label: 'NEW', onPress: handleCreate }} />
        <Divider />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Banners failed to load"
          body="We could not restore your saved banners and AI copy variants. Retry before editing or assigning campaign creative."
          actionLabel="RETRY BANNERS"
          onAction={() => {
            void loadBanners();
          }}
        />
      </SafeAreaView>
    );
  }

  if (!isLoading && banners.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="BANNERS" action={{ label: 'NEW', onPress: handleCreate }} />
        <Divider />
        <EmptyState
          message="NO BANNERS."
          actionLabel="CREATE BANNER"
          onAction={handleCreate}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="BANNERS" action={{ label: 'NEW', onPress: handleCreate }} />
      <Divider />
      <FlatList
        data={banners}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={renderSeparator}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      />

      {/* AI Copy Bottom Sheet Modal */}
      <Modal
        visible={copySheetBanner !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setCopySheetBanner(null)}
        testID="copy-sheet-modal"
      >
        {copySheetBanner && (
          <AICopySheet
            banner={copySheetBanner}
            onClose={() => setCopySheetBanner(null)}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  routeStateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  routeStateTitle: {
    textAlign: 'center',
  },
  routeStateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateActionWrap: {
    alignSelf: 'stretch',
    maxWidth: 320,
  },
  list: {
    paddingBottom: spacing.xxl,
  },
  bannerCard: {
    gap: spacing.xs,
  },
  dimText: {
    marginTop: spacing.xs,
  },
  statsText: {
    marginTop: spacing.xs,
  },
  copyPreview: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    gap: spacing.xs,
  },
  copyHeadlineText: {
    fontWeight: '600',
  },
  copyCtaText: {
    letterSpacing: 1.5,
  },
  copyRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  copyChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  copyChipPressed: {
    opacity: 0.6,
  },

  // ─── Bottom Sheet ─────────────────────────────────────────────────────────
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    maxHeight: '88%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
  },
  sheetScroll: {
    flexGrow: 1,
  },
  sheetContent: {
    padding: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  sectionLabel: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  styleChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 0.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  styleChipSelected: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  styleDesc: {
    marginTop: spacing.xs,
  },
  buttonRow: {
    marginTop: spacing.md,
  },
  divider: {
    marginVertical: spacing.md,
  },
  variantCard: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  variantSubtext: {
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  ctaBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 0.5,
    borderColor: colors.coral,
    marginTop: spacing.xs,
  },
});
