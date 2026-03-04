import { useEffect, useCallback } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTemplateStore } from '../../../lib/stores/templates';
import { Text, Card, Divider, EmptyState, ScreenHeader } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import type { Template, TemplateCategory } from '../../../lib/types/template';

const CATEGORIES: Array<{ label: string; value: TemplateCategory | null }> = [
  { label: 'ALL', value: null },
  { label: 'PROFESSIONAL', value: 'professional' },
  { label: 'CREATIVE', value: 'creative' },
  { label: 'MINIMAL', value: 'minimal' },
  { label: 'BOLD', value: 'bold' },
];

export default function TemplateGalleryScreen() {
  const router = useRouter();

  const templates = useTemplateStore((s) => s.templates);
  const isLoading = useTemplateStore((s) => s.isLoading);
  const selectedCategory = useTemplateStore((s) => s.selectedCategory);
  const loadTemplates = useTemplateStore((s) => s.loadTemplates);
  const filteredTemplates = useTemplateStore((s) => s.filteredTemplates);
  const setCategory = useTemplateStore((s) => s.setCategory);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const displayedTemplates = filteredTemplates();

  const handleTemplatePress = useCallback(
    (templateId: string) => {
      router.push(`/template/${templateId}`);
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: Template }) => (
      <Pressable
        onPress={() => handleTemplatePress(item.id)}
        accessibilityLabel={`Template ${item.name}, category ${item.category}`}
        accessibilityRole="button"
      >
        <Card padding={spacing.md}>
          {/* Category label in coral above name */}
          <Text variant="caption" color={colors.coral} style={styles.categoryLabel}>
            {item.category.toUpperCase()}
            {item.isPremium ? ' · PREMIUM' : ''}
          </Text>
          <Text variant="title" color={colors.fg}>
            {item.name}
          </Text>
          {/* Layout as brief description substitute */}
          <Text variant="body" color={colors.fgSecondary} style={styles.description}>
            {item.config.layout.charAt(0).toUpperCase() + item.config.layout.slice(1)} layout
            {' · '}
            {item.config.blocks.filter((b) => b.enabled).length}{' '}
            {item.config.blocks.filter((b) => b.enabled).length === 1 ? 'block' : 'blocks'}
          </Text>
        </Card>
      </Pressable>
    ),
    [handleTemplatePress]
  );

  if (isLoading && templates.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="TEMPLATES" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.fg} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="TEMPLATES" />

      {/* Category filter bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBarContainer}
        contentContainerStyle={styles.filterBar}
      >
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.value;
          return (
            <Pressable
              key={cat.label}
              onPress={() => setCategory(cat.value)}
              style={[styles.filterChip, active && styles.filterChipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                variant="caption"
                color={active ? colors.white : colors.fgSecondary}
              >
                {cat.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Divider />

      {displayedTemplates.length === 0 ? (
        <EmptyState message={'NO TEMPLATES\nFOUND.'} />
      ) : (
        <FlatList
          data={displayedTemplates}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={Divider}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBarContainer: {
    flexGrow: 0,
    backgroundColor: colors.bg,
  },
  filterBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  filterChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  filterChipActive: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  list: {
    paddingBottom: spacing.xl,
  },
  categoryLabel: {
    marginBottom: spacing.xs,
  },
  description: {
    marginTop: spacing.xs,
  },
});
