import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator, Pressable } from 'react-native';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { DynamicBlockRecord } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  error: '#FF4D6A',
  primary: '#7C3AED',
  primaryLight: '#1E0A3C',
  white: '#FFFFFF',
} as const;

function blockLabel(type: string): string {
  return DYNAMIC_BLOCK_TYPES.find((t) => t.value === type)?.label ?? type;
}

function configSummary(block: DynamicBlockRecord): string {
  const config = block.config as Record<string, unknown>;
  if (block.blockType === 'qr_code') return String(config.data ?? '');
  if (block.blockType === 'countdown') return String(config.label || config.targetDate || '');
  return '';
}

export default function DynamicBlocksListScreen() {
  const router = useRouter();
  const { blocks, isLoading, error, loadBlocks } = useDynamicBlockStore();
  const [fabOpen, setFabOpen] = useState(false);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const renderItem = useCallback(
    ({ item }: { item: DynamicBlockRecord }) => (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/dynamic/${item.id}`)}
        accessibilityLabel={`${blockLabel(item.blockType)} block`}
      >
        <View style={styles.cardContent}>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>{blockLabel(item.blockType)}</Text>
            {configSummary(item) ? (
              <Text style={styles.cardSubtitle} numberOfLines={1}>{configSummary(item)}</Text>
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
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Go back">
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dynamic Blocks</Text>
        <View style={styles.backBtn} />
      </View>

      {isLoading && !blocks.length ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={[styles.bodyLarge, { color: C.error }]}>{error}</Text>
        </View>
      ) : blocks.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.headlineSmall}>No Dynamic Blocks</Text>
          <Text style={[styles.bodyMedium, { color: C.textMuted, marginTop: spacing.sm }]}>
            Create a QR code or countdown timer to get started.
          </Text>
        </View>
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
              style={styles.fabAction}
              onPress={() => { setFabOpen(false); router.push('/dynamic/qr'); }}
              accessibilityLabel="Create QR Code block"
            >
              <Text style={styles.fabActionText}>QR Code</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.fabAction}
              onPress={() => { setFabOpen(false); router.push('/dynamic/countdown'); }}
              accessibilityLabel="Create Countdown block"
            >
              <Text style={styles.fabActionText}>Countdown</Text>
            </TouchableOpacity>
          </View>
        )}
        <Pressable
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
  container: { flex: 1, backgroundColor: C.bg },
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  list: { padding: spacing.md, paddingBottom: 100 },
  card: {
    backgroundColor: C.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: spacing.sm,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  cardInfo: { flex: 1, marginRight: spacing.sm },
  cardTitle: { fontSize: 15, fontWeight: '600', color: C.text },
  cardSubtitle: { fontSize: 13, color: C.textMuted, marginTop: 2 },
  ttlBadge: {
    backgroundColor: C.primaryLight,
    borderRadius: borderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: C.primary,
  },
  ttlText: { fontSize: 11, color: C.primary, fontWeight: '600' },
  headlineSmall: { fontSize: 20, fontWeight: '600', color: C.text, marginBottom: spacing.sm },
  bodyLarge: { fontSize: 16, color: C.text },
  bodyMedium: { fontSize: 14, color: C.text },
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
    backgroundColor: C.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  fabActionText: { color: C.text, fontSize: 14, fontWeight: '600' },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  fabPressed: { opacity: 0.85 },
  fabIcon: { fontSize: 28, color: C.white, fontWeight: '300', lineHeight: 32 },
});
