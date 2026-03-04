import { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import { Text, Button, Chip, Appbar, Card, Menu, useTheme } from 'react-native-paper';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { useSignatureStore } from '../../lib/stores/signatures';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function DynamicBlockDetailScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, deleteBlock, assignToSignature } = useDynamicBlockStore();
  const { signatures } = useSignatureStore();
  const [menuVisible, setMenuVisible] = useState(false);

  const block = blocks.find((b) => b.id === id);

  const handleAssign = useCallback(
    async (signatureId: string | null) => {
      if (!block) return;
      setMenuVisible(false);
      await assignToSignature(block.id, signatureId);
    },
    [block, assignToSignature]
  );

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

        <Card style={styles.card} mode="outlined">
          <Card.Title title="Signature" />
          <Card.Content>
            {block.signatureId ? (
              <Chip icon="link" style={styles.signatureChip}>
                {signatures.find((s) => s.id === block.signatureId)?.name ?? 'Linked'}
              </Chip>
            ) : (
              <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
                Not linked to any signature
              </Text>
            )}
            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <Button
                  mode="outlined"
                  onPress={() => setMenuVisible(true)}
                  style={styles.assignBtn}
                >
                  {block.signatureId ? 'Change Signature' : 'Assign to Signature'}
                </Button>
              }
            >
              {block.signatureId && <Menu.Item title="Unlink" onPress={() => handleAssign(null)} />}
              {signatures.map((sig) => (
                <Menu.Item key={sig.id} title={sig.name} onPress={() => handleAssign(sig.id)} />
              ))}
              {signatures.length === 0 && <Menu.Item title="No signatures yet" disabled />}
            </Menu>
          </Card.Content>
        </Card>

        <Button
          mode="contained"
          onPress={() => router.push(`/dynamic/edit?id=${block.id}`)}
          style={styles.editButton}
        >
          Edit Block
        </Button>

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
  signatureChip: { marginBottom: spacing.sm },
  assignBtn: { marginTop: spacing.sm },
  editButton: { marginTop: spacing.md, borderRadius: borderRadius.md },
  deleteButton: {
    marginTop: spacing.sm,
    borderColor: appTheme.colors.error,
    borderRadius: borderRadius.md,
  },
});
