import { useEffect, useState, useMemo } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Appbar, Button, Chip, Text, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useTemplateStore } from '../../lib/stores/templates';
import { usePlanStore } from '../../lib/stores/plan';
import { generateSignatureHTML } from '../../lib/html-generator';
import { UpgradePrompt } from '../../lib/components/UpgradePrompt';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

function ColorSwatch({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <View
      style={[
        styles.swatch,
        {
          backgroundColor: color,
          width: size,
          height: size,
          borderRadius: size / 4,
        },
      ]}
    />
  );
}

export default function TemplatePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  const templates = useTemplateStore((s) => s.templates);
  const loadTemplates = useTemplateStore((s) => s.loadTemplates);
  const templatesLoading = useTemplateStore((s) => s.isLoading);
  const applyTemplate = useTemplateStore((s) => s.applyTemplate);
  const loadPlan = usePlanStore((s) => s.loadPlan);
  const planLoading = usePlanStore((s) => s.isLoading);
  const canAccessPremium = usePlanStore((s) => s.canAccessPremium);

  const [upgradeVisible, setUpgradeVisible] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const template = useMemo(() => templates.find((t) => t.id === id), [templates, id]);

  useEffect(() => {
    loadPlan();
    if (templates.length === 0) {
      loadTemplates();
    }
  }, [loadPlan, loadTemplates, templates.length]);

  const previewHtml = useMemo(() => {
    if (!template) return '';
    const result = generateSignatureHTML(template.config);
    return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:16px;font-family:sans-serif;}</style></head><body>${result.html}</body></html>`;
  }, [template]);

  const handleUseTemplate = async () => {
    if (!template) return;

    if (template.isPremium && !canAccessPremium()) {
      setUpgradeVisible(true);
      return;
    }

    setApplying(true);
    setError(null);
    try {
      const newId = await applyTemplate(template.id);
      router.replace(`/editor/${newId}`);
    } catch (err) {
      setApplying(false);
      setError(err instanceof Error ? err.message : 'Failed to apply template');
    }
  };

  const handleBrowseFree = () => {
    setUpgradeVisible(false);
    router.back();
  };

  if (!template) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => router.back()} />
          <Appbar.Content title={templatesLoading ? 'Loading...' : 'Template Not Found'} />
        </Appbar.Header>
        <View style={styles.centered}>
          {templatesLoading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          ) : (
            <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
              This template could not be found.
            </Text>
          )}
        </View>
      </View>
    );
  }

  const { primaryColor, secondaryColor, linkColor } = template.config.styles;
  const blockCount = template.config.blocks.filter((b) => b.enabled).length;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title={template.name} />
      </Appbar.Header>

      <ScrollView style={styles.scrollContent} contentContainerStyle={styles.scrollInner}>
        {/* Preview */}
        <View style={[styles.previewContainer, { backgroundColor: theme.colors.surface }]}>
          <WebView
            source={{ html: previewHtml }}
            style={styles.webview}
            scrollEnabled={false}
            nestedScrollEnabled={false}
          />
        </View>

        {/* Info Section */}
        <View style={styles.infoSection}>
          <View style={styles.chipRow}>
            <Chip icon="view-grid" compact>
              {template.config.layout.charAt(0).toUpperCase() + template.config.layout.slice(1)}
            </Chip>
            <Chip icon="puzzle" compact>
              {blockCount} {blockCount === 1 ? 'block' : 'blocks'}
            </Chip>
            {template.isPremium && (
              <Chip
                icon={() => (
                  <MaterialCommunityIcons name="lock" size={16} color={theme.colors.tertiary} />
                )}
                compact
              >
                Premium
              </Chip>
            )}
          </View>

          <Text
            variant="labelMedium"
            style={[styles.paletteLabel, { color: theme.colors.onSurfaceVariant }]}
          >
            Color Palette
          </Text>
          <View style={styles.paletteRow}>
            <View style={styles.paletteItem}>
              <ColorSwatch color={primaryColor} />
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Primary
              </Text>
            </View>
            <View style={styles.paletteItem}>
              <ColorSwatch color={secondaryColor} />
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Secondary
              </Text>
            </View>
            <View style={styles.paletteItem}>
              <ColorSwatch color={linkColor} />
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Link
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Action Button */}
      <View style={[styles.actionBar, { backgroundColor: theme.colors.surface }]}>
        {error && (
          <Text variant="bodySmall" style={[styles.errorText, { color: theme.colors.error }]}>
            {error}
          </Text>
        )}
        <Button
          mode="contained"
          onPress={handleUseTemplate}
          loading={applying || planLoading}
          disabled={applying || planLoading}
          style={styles.actionButton}
          icon="check"
        >
          Use This Template
        </Button>
      </View>

      <UpgradePrompt
        visible={upgradeVisible}
        templateName={template.name}
        onDismiss={() => setUpgradeVisible(false)}
        onBrowseFree={handleBrowseFree}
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
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingBottom: spacing.md,
  },
  previewContainer: {
    margin: spacing.md,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    minHeight: 300,
  },
  webview: {
    minHeight: 300,
  },
  infoSection: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  paletteLabel: {
    marginBottom: spacing.sm,
  },
  paletteRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  paletteItem: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  swatch: {
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  errorText: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  actionBar: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: appTheme.colors.border,
  },
  actionButton: {
    borderRadius: borderRadius.md,
  },
});
