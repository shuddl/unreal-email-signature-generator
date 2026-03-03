import { useEffect, useCallback } from 'react';
import {
  View,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Card, Chip, Text, Button, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useTemplateStore } from '../../../lib/stores/templates';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { Template, TemplateCategory } from '../../../lib/types/template';

const CATEGORIES: Array<{ label: string; value: TemplateCategory | null }> = [
  { label: 'All', value: null },
  { label: 'Professional', value: 'professional' },
  { label: 'Creative', value: 'creative' },
  { label: 'Minimal', value: 'minimal' },
  { label: 'Bold', value: 'bold' },
];

const COLUMN_GAP = spacing.md;
const SCREEN_PADDING = spacing.md;
const NUM_COLUMNS = 2;
const cardWidth = (Dimensions.get('window').width - SCREEN_PADDING * 2 - COLUMN_GAP) / NUM_COLUMNS;

function ColorSwatch({ color }: { color: string }) {
  return <View style={[styles.swatch, { backgroundColor: color }]} />;
}

function TemplateCard({ template, onPress }: { template: Template; onPress: () => void }) {
  const theme = useTheme();
  const { primaryColor, secondaryColor, linkColor } = template.config.styles;

  return (
    <Card style={[styles.card, { width: cardWidth }]} onPress={onPress}>
      <Card.Content style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text variant="titleSmall" numberOfLines={1} style={styles.cardTitle}>
            {template.name}
          </Text>
          {template.isPremium && (
            <MaterialCommunityIcons name="lock" size={16} color={theme.colors.tertiary} />
          )}
        </View>

        <Text
          variant="labelSmall"
          style={[styles.categoryLabel, { color: theme.colors.onSurfaceVariant }]}
        >
          {template.category.charAt(0).toUpperCase() + template.category.slice(1)}
        </Text>

        <View style={styles.colorStrip}>
          <ColorSwatch color={primaryColor} />
          <ColorSwatch color={secondaryColor} />
          <ColorSwatch color={linkColor} />
        </View>
      </Card.Content>
    </Card>
  );
}

export default function TemplateGalleryScreen() {
  const router = useRouter();
  const theme = useTheme();

  const templates = useTemplateStore((s) => s.templates);
  const isLoading = useTemplateStore((s) => s.isLoading);
  const error = useTemplateStore((s) => s.error);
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
    ({ item, index }: { item: Template; index: number }) => (
      <View style={[styles.cardWrapper, index % 2 === 0 ? styles.cardLeft : styles.cardRight]}>
        <TemplateCard template={item} onPress={() => handleTemplatePress(item.id)} />
      </View>
    ),
    [handleTemplatePress]
  );

  if (isLoading && templates.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (error && templates.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
        <Text variant="bodyLarge" style={[styles.errorText, { color: theme.colors.error }]}>
          {error}
        </Text>
        <Button mode="contained" onPress={loadTemplates} style={styles.retryButton}>
          Retry
        </Button>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterBar}
        style={styles.filterBarContainer}
      >
        {CATEGORIES.map((cat) => (
          <Chip
            key={cat.label}
            selected={selectedCategory === cat.value}
            onPress={() => setCategory(cat.value)}
            style={styles.filterChip}
            mode="outlined"
          >
            {cat.label}
          </Chip>
        ))}
      </ScrollView>

      {displayedTemplates.length === 0 ? (
        <View style={styles.centered}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            No templates found
          </Text>
        </View>
      ) : (
        <FlatList
          data={displayedTemplates}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          numColumns={NUM_COLUMNS}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        />
      )}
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
  filterBarContainer: {
    flexGrow: 0,
  },
  filterBar: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  filterChip: {
    marginRight: spacing.xs,
  },
  grid: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: spacing.xl,
  },
  cardWrapper: {
    marginBottom: COLUMN_GAP,
  },
  cardLeft: {
    paddingRight: COLUMN_GAP / 2,
  },
  cardRight: {
    paddingLeft: COLUMN_GAP / 2,
  },
  card: {
    borderRadius: borderRadius.md,
  },
  cardContent: {
    paddingVertical: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitle: {
    flex: 1,
    fontWeight: '600',
    marginRight: spacing.xs,
  },
  categoryLabel: {
    marginBottom: spacing.sm,
    textTransform: 'capitalize',
  },
  colorStrip: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  swatch: {
    width: 20,
    height: 20,
    borderRadius: borderRadius.sm,
  },
  errorText: {
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
  },
});
