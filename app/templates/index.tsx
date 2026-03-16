import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTemplateStore } from '../../lib/stores/templates';
import type { Template, TemplateCategory } from '../../lib/types/template';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import {
  ScreenHeader,
  Text,
  Card,
  Divider,
  EmptyState,
  Button,
} from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

type CategoryFilter = 'all' | TemplateCategory;

const FILTERS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'ALL' },
  { value: 'professional', label: 'PRO' },
  { value: 'creative', label: 'CREATIVE' },
  { value: 'minimal', label: 'MINIMAL' },
  { value: 'bold', label: 'BOLD' },
];

function TemplateCard({
  template,
  onPress,
}: {
  template: Template;
  onPress: () => void;
}) {
  const blockCount = template.config.blocks.filter((block) => block.enabled).length;
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      <Card padding={spacing.md}>
        <View style={styles.cardTop}>
          <Text variant="title">{template.name.toUpperCase()}</Text>
          {template.isPremium ? (
            <Text variant="caption" color={colors.coral}>
              PREMIUM
            </Text>
          ) : null}
        </View>
        <Text variant="caption" color={colors.fgSecondary}>
          {template.category.toUpperCase()}
          {template.industry ? ` · ${template.industry.toUpperCase()}` : ''}
        </Text>
        <Text variant="caption" color={colors.fgSecondary} style={styles.cardMeta}>
          {template.config.layout.toUpperCase()} · {blockCount} {blockCount === 1 ? 'BLOCK' : 'BLOCKS'}
        </Text>
      </Card>
    </Pressable>
  );
}

export default function TemplatesScreen() {
  const router = useRouter();
  const templates = useTemplateStore((s) => s.templates);
  const isLoading = useTemplateStore((s) => s.isLoading);
  const error = useTemplateStore((s) => s.error);
  const loadTemplates = useTemplateStore((s) => s.loadTemplates);
  const [activeFilter, setActiveFilter] = useState<CategoryFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'template_list_view', route: '/templates' });
    loadTemplates();
  }, [loadTemplates]);

  const filteredTemplates = useMemo(() => {
    if (activeFilter === 'all') return templates;
    return templates.filter((template) => template.category === activeFilter);
  }, [activeFilter, templates]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadTemplates();
    setRefreshing(false);
  }, [loadTemplates]);

  if (isLoading && templates.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="TEMPLATES" showBack fallbackHref="/work" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && templates.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="TEMPLATES" showBack fallbackHref="/work" />
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral} style={styles.centerText}>
            {error.toUpperCase()}
          </Text>
          <Button label="RETRY" mode="ghost" onPress={() => loadTemplates()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="TEMPLATES" showBack fallbackHref="/work" />

      <View style={styles.filterRow}>
        {FILTERS.map((filter, index) => (
          <View key={filter.value} style={styles.filterItem}>
            {index > 0 ? (
              <Text variant="body" color={colors.fgSecondary}>
                {' · '}
              </Text>
            ) : null}
            <Pressable onPress={() => setActiveFilter(filter.value)} accessibilityRole="tab">
              <Text
                variant="body"
                color={activeFilter === filter.value ? colors.fg : colors.fgSecondary}
              >
                {filter.label}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      <Divider />

      <FlatList
        data={filteredTemplates}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TemplateCard template={item} onPress={() => router.push(`/template/${item.id}`)} />
        )}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            message={activeFilter === 'all' ? 'NO TEMPLATES YET.' : 'NO MATCHING TEMPLATES.'}
            actionLabel="SHOW ALL"
            onAction={() => setActiveFilter('all')}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  centerText: {
    textAlign: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filterItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  cardMeta: {
    marginTop: spacing.xs,
  },
});
