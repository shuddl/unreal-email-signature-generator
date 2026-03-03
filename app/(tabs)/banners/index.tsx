import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { Text, Card, FAB, Chip, ActivityIndicator, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../../lib/stores/banners';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { BannerRecord } from '../../../lib/types/banner';

export default function BannersScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { banners, isLoading, error, loadBanners, deleteBanner } = useBannerStore();
  const [refreshing, setRefreshing] = useState(false);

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

  const renderItem = useCallback(
    ({ item }: { item: BannerRecord }) => (
      <Card
        style={styles.card}
        onPress={() => handlePress(item.id)}
        onLongPress={() => handleDelete(item.id, item.prompt)}
        mode="outlined"
      >
        <Card.Cover source={{ uri: item.imageUrl }} style={styles.cover} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" numberOfLines={1} style={styles.prompt}>
            {item.prompt}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.chipGroup}>
              <Chip compact textStyle={styles.chipText}>
                {item.dimensions}
              </Chip>
              {item.abVariant && (
                <Chip compact icon="ab-testing" textStyle={styles.chipText}>
                  {item.abVariant}
                </Chip>
              )}
            </View>
            <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
              {item.impressions} views · {item.clicks} clicks
            </Text>
          </View>
        </Card.Content>
      </Card>
    ),
    [handlePress, handleDelete, theme]
  );

  if (isLoading && banners.length === 0) {
    return (
      <View style={styles.centered} testID="banners-loading">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error && banners.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="bodyLarge" style={{ color: theme.colors.error }}>
          {error}
        </Text>
      </View>
    );
  }

  if (!isLoading && banners.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall" style={styles.emptyTitle}>
          No Banners Yet
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          Create your first AI-generated banner.
        </Text>
        <FAB
          icon="plus"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={handleCreate}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={banners}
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
  container: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyTitle: { marginBottom: spacing.sm },
  list: { padding: spacing.md, paddingBottom: 80 },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  cover: {
    height: 120,
    borderTopLeftRadius: borderRadius.md,
    borderTopRightRadius: borderRadius.md,
  },
  cardContent: { paddingTop: spacing.sm },
  prompt: { fontWeight: '500', marginBottom: spacing.xs },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipGroup: { flexDirection: 'row', gap: spacing.xs },
  chipText: { fontSize: 11 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },
});
