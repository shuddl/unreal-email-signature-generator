import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { Text, Card, FAB, IconButton, Menu, ActivityIndicator, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { useInstallStore } from '../../../lib/stores/install';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { SignatureRecord } from '../../../lib/stores/signatures';

export default function SignaturesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { signatures, isLoading, loadSignatures, createSignature, deleteSignature } =
    useSignatureStore();
  const [refreshing, setRefreshing] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const copySignatureHTML = useInstallStore((s) => s.copySignatureHTML);

  useEffect(() => {
    loadSignatures();
  }, [loadSignatures]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSignatures();
    setRefreshing(false);
  }, [loadSignatures]);

  const handleCreate = useCallback(async () => {
    try {
      const id = await createSignature();
      router.push(`/editor/${id}`);
    } catch {
      // error is set in the store
    }
  }, [createSignature, router]);

  const handlePress = useCallback(
    (id: string) => {
      router.push(`/editor/${id}`);
    },
    [router]
  );

  const handleDelete = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Signature', `Delete "${name}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSignature(id) },
      ]);
    },
    [deleteSignature]
  );

  const renderItem = useCallback(
    ({ item }: { item: SignatureRecord }) => (
      <Card
        style={styles.card}
        onPress={() => handlePress(item.id)}
        mode="outlined"
        accessibilityLabel={`Signature ${item.name}, ${item.config.blocks.length} blocks, version ${item.version}`}
        accessibilityRole="button"
      >
        <Card.Title
          title={item.name}
          subtitle={`${item.config.blocks.length} blocks \u00B7 v${item.version}`}
          right={(props) => (
            <Menu
              visible={openMenuId === item.id}
              onDismiss={() => setOpenMenuId(null)}
              anchor={
                <IconButton
                  {...props}
                  icon="dots-vertical"
                  onPress={() => setOpenMenuId(item.id)}
                />
              }
            >
              <Menu.Item
                title="Edit"
                leadingIcon="pencil"
                onPress={() => {
                  setOpenMenuId(null);
                  handlePress(item.id);
                }}
              />
              <Menu.Item
                title="Copy HTML"
                leadingIcon="content-copy"
                onPress={() => {
                  setOpenMenuId(null);
                  copySignatureHTML(item.id);
                }}
              />
              <Menu.Item
                title="Version History"
                leadingIcon="history"
                onPress={() => {
                  setOpenMenuId(null);
                  router.push(`/signature/${item.id}/versions`);
                }}
              />
              <Menu.Item
                title="Install Guide"
                leadingIcon="download"
                onPress={() => {
                  setOpenMenuId(null);
                  router.push(`/signature/${item.id}/install`);
                }}
              />
              <Menu.Item
                title="Delete"
                leadingIcon="delete-outline"
                onPress={() => {
                  setOpenMenuId(null);
                  handleDelete(item.id, item.name);
                }}
              />
            </Menu>
          )}
        />
      </Card>
    ),
    [handlePress, handleDelete, copySignatureHTML, openMenuId, router]
  );

  // Loading state — only show spinner on initial load when there are no signatures
  if (isLoading && signatures.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Empty state
  if (!isLoading && signatures.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall" style={styles.emptyTitle}>
          No Signatures Yet
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          Tap + to create your first signature.
        </Text>
        <FAB
          icon="plus"
          label="Create"
          accessibilityLabel="Create new signature"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={handleCreate}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={signatures}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      />
      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={handleCreate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyTitle: {
    marginBottom: spacing.sm,
  },
  list: {
    padding: spacing.md,
    paddingBottom: 80, // room for FAB
  },
  card: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },
});
