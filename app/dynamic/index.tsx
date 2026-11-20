import { useCallback, useEffect, useState } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Pressable,
  Text,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { DynamicBlockRecord } from '../../lib/types/dynamic-block';
import { colors, radius, spacing, touchTarget, type } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

function blockLabel(type: string): string {
  return DYNAMIC_BLOCK_TYPES.find((t) => t.value === type)?.label ?? type;
}

function configSummary(block: DynamicBlockRecord): string {
  const config = block.config as Record<string, unknown>;
  if (block.blockType === 'qr_code') return String(config.data ?? '');
  if (block.blockType === 'countdown') return String(config.label || config.targetDate || '');
  return '';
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
        <Text style={styles.routeStateBadgeBadgeText}>{eyebrow}</Text>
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

export default function DynamicBlocksListScreen() {
  const router = useRouter();
  const { blocks, isLoading, error, loadBlocks } = useDynamicBlockStore();
  const [fabOpen, setFabOpen] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'dynamic_list_view', route: '/dynamic' });
    loadBlocks();
  }, [loadBlocks]);

  const renderItem = useCallback(
    ({ item }: { item: DynamicBlockRecord }) => (
      <TouchableOpacity
        testID={`dynamic-list-card-${item.id}`}
        style={styles.card}
        onPress={() => router.push(`/dynamic/${item.id}`)}
        accessibilityLabel={`${blockLabel(item.blockType)} block`}
      >
        <View style={styles.cardContent}>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>{blockLabel(item.blockType)}</Text>
            {configSummary(item) ? (
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {configSummary(item)}
              </Text>
            ) : null}
          </View>
          <View style={styles.ttlBadge}>
            <Text style={styles.ttlText}>{item.cacheTtl}s</Text>
          </View>
        </View>
      </TouchableOpacity>
    ),
    [router]
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBackOrFallback(router, '/create')}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dynamic Blocks</Text>
        <View style={styles.backBtn} />
      </View>

      {isLoading && !blocks.length ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      ) : error ? (
        <RouteStatePanel
          eyebrow="Load issue"
          title="Dynamic blocks failed to load"
          body="We could not load your live content blocks. Retry to restore the list before editing or launching a new block."
          actionLabel="Retry loading blocks"
          onAction={() => {
            void loadBlocks();
          }}
        />
      ) : blocks.length === 0 ? (
        <RouteStatePanel
          eyebrow="Live content"
          title="No Dynamic Blocks"
          body="Start with a QR block so you can publish a live destination immediately, then layer in countdowns as campaigns mature."
          actionLabel="Create your first QR block"
          onAction={() => router.push('/dynamic/qr')}
        />
      ) : (
        <FlatList
          data={blocks}
          keyExtractor={(b) => b.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}

      {/* FAB area */}
      <View style={styles.fabContainer}>
        {fabOpen && (
          <View style={styles.fabActions}>
            <TouchableOpacity
              testID="dynamic-list-fab-action-qr"
              style={styles.fabAction}
              onPress={() => {
                setFabOpen(false);
                router.push('/dynamic/qr');
              }}
              accessibilityLabel="Create QR Code block"
            >
              <Text style={styles.fabActionText}>QR Code</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="dynamic-list-fab-action-countdown"
              style={styles.fabAction}
              onPress={() => {
                setFabOpen(false);
                router.push('/dynamic/countdown');
              }}
              accessibilityLabel="Create Countdown block"
            >
              <Text style={styles.fabActionText}>Countdown</Text>
            </TouchableOpacity>
          </View>
        )}
        <Pressable
          testID="dynamic-list-fab-toggle"
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          onPress={() => setFabOpen((o) => !o)}
          accessibilityLabel={fabOpen ? 'Close menu' : 'Add dynamic block'}
        >
          <Text style={styles.fabIcon}>{fabOpen ? '×' : '+'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { width: 60, minHeight: touchTarget.min, justifyContent: 'center' },
  backText: { ...type.body, color: colors.coral, fontWeight: '600' },
  headerTitle: { ...type.title, fontWeight: '600', color: colors.fg },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeBadgeText: {
    ...type.caption,
    color: colors.coral,
    fontWeight: '700',
  },
  routeStateTitle: {
    ...type.headline,
    color: colors.fg,
    textAlign: 'center',
  },
  routeStateBody: {
    ...type.body,
    color: colors.fgSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateAction: {
    marginTop: spacing.sm,
    minHeight: touchTarget.min,
    backgroundColor: colors.fg,
    borderRadius: radius.none,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: {
    ...type.body,
    color: colors.white,
    fontWeight: '700',
  },
  list: { padding: spacing.md, paddingBottom: 100 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  cardInfo: { flex: 1, marginRight: spacing.sm },
  cardTitle: { ...type.body, fontWeight: '600', color: colors.fg },
  cardSubtitle: { ...type.body, color: colors.fgSecondary, marginTop: 2 },
  ttlBadge: {
    backgroundColor: colors.coralMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.coral,
  },
  ttlText: { ...type.caption, color: colors.coral, fontWeight: '600' },
  headlineSmall: { ...type.headline, color: colors.fg, marginBottom: spacing.sm },
  bodyLarge: { ...type.title, color: colors.fg },
  bodyMedium: { ...type.body, color: colors.fg },
  fabContainer: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.lg,
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  fabActions: {
    alignItems: 'flex-end',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  fabAction: {
    minHeight: touchTarget.min,
    backgroundColor: colors.surface,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  fabActionText: { ...type.body, color: colors.fg, fontWeight: '600' },
  fab: {
    width: 56,
    height: 56,
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    borderRadius: radius.none,
    backgroundColor: colors.fg,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(10, 10, 10, 0.12)',
  },
  fabPressed: { opacity: 0.85 },
  fabIcon: { fontSize: 28, color: colors.white, fontWeight: '300', lineHeight: 32 },
});
