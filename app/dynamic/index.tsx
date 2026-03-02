import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { Text, Card, Chip, FAB, Appbar, ActivityIndicator, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { DynamicBlockRecord } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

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
  const theme = useTheme();
  const { blocks, isLoading, error, loadBlocks } = useDynamicBlockStore();

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const renderItem = useCallback(
    ({ item }: { item: DynamicBlockRecord }) => (
      <Card style={styles.card} mode="outlined" onPress={() => router.push(`/dynamic/${item.id}`)}>
        <Card.Title
          title={blockLabel(item.blockType)}
          subtitle={configSummary(item)}
          right={() => (
            <Chip style={styles.ttlChip} textStyle={styles.ttlText}>
              {item.cacheTtl}s
            </Chip>
          )}
        />
      </Card>
    ),
    [router]
  );

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Dynamic Blocks" />
      </Appbar.Header>

      {isLoading && !blocks.length ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text variant="bodyLarge" style={{ color: theme.colors.error }}>
            {error}
          </Text>
        </View>
      ) : blocks.length === 0 ? (
        <View style={styles.centered}>
          <Text variant="headlineSmall">No Dynamic Blocks</Text>
          <Text
            variant="bodyMedium"
            style={{ color: theme.colors.secondary, marginTop: spacing.sm }}
          >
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

      <FAB.Group
        open={false}
        visible
        icon="plus"
        actions={[
          {
            icon: 'qrcode',
            label: 'QR Code',
            onPress: () => router.push('/dynamic/qr'),
          },
          {
            icon: 'timer-sand',
            label: 'Countdown',
            onPress: () => router.push('/dynamic/countdown'),
          },
        ]}
        onStateChange={() => {}}
        style={styles.fab}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  list: { padding: spacing.md, paddingBottom: 100 },
  card: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  ttlChip: { marginRight: spacing.md },
  ttlText: { fontSize: 11 },
  fab: { position: 'absolute', right: 0, bottom: 0 },
});
