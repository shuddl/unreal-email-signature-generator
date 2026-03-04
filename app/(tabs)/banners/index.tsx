import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../../lib/stores/banners';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Divider } from '../../../components/ui/Divider';
import { Card } from '../../../components/ui/Card';
import { Text } from '../../../components/ui/Text';
import { EmptyState } from '../../../components/ui/EmptyState';
import { colors, spacing } from '../../../lib/constants/design';
import type { BannerRecord } from '../../../lib/types/banner';

export default function BannersScreen() {
  const router = useRouter();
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
        onPress={() => handlePress(item.id)}
        onLongPress={() => handleDelete(item.id, item.prompt)}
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
      </Card>
    ),
    [handlePress, handleDelete]
  );

  const renderSeparator = useCallback(() => <Divider />, []);

  if (isLoading && banners.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']} testID="banners-loading">
        <ScreenHeader title="BANNERS" action={{ label: 'NEW', onPress: handleCreate }} />
        <Divider />
        <View style={styles.centered}>
          <Text variant="caption" color={colors.fgSecondary}>
            LOADING...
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
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral}>
            {error}
          </Text>
        </View>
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
    </SafeAreaView>
  );
}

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
});
