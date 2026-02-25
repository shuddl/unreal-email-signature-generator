import { useCallback } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { Text, Button, Chip, Appbar, Card, useTheme } from 'react-native-paper';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function DynamicBlockDetailScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, deleteBlock } = useDynamicBlockStore();

  const block = blocks.find((b) => b.id === id);

  const handleDelete = useCallback(() => {
    if (!block) return;
    Alert.alert('Delete Block', 'Delete this dynamic block? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBlock(block.id);
          router.back();
        },
      },
    ]);
  }, [block, deleteBlock, router]);

  if (!block) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall">Not Found</Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          This dynamic block does not exist.
        </Text>
      </View>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;
  const config = block.config as Record<string, unknown>;

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Dynamic Block" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.chipRow}>
          <Chip icon="shape">{typeLabel}</Chip>
          <Chip icon="timer-sand">TTL: {block.cacheTtl}s</Chip>
        </View>

        <Card style={styles.card} mode="outlined">
          <Card.Title title="Configuration" />
          <Card.Content>
            {Object.entries(config).map(([key, value]) => (
              <View key={key} style={styles.configRow}>
                <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
                  {key}
                </Text>
                <Text variant="bodyMedium" numberOfLines={2}>
                  {String(value)}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>

        {block.signatureId && (
          <Chip icon="link" style={styles.signatureChip}>
            Linked to signature
          </Chip>
        )}

        <Button
          mode="outlined"
          onPress={handleDelete}
          textColor={theme.colors.error}
          style={styles.deleteButton}
        >
          Delete Block
        </Button>
      </ScrollView>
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
  content: { padding: spacing.md, paddingBottom: 80 },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  configRow: { marginBottom: spacing.sm },
  signatureChip: { marginBottom: spacing.md },
  deleteButton: {
    marginTop: spacing.md,
    borderColor: '#EF4444',
    borderRadius: borderRadius.md,
  },
});
