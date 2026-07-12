import { useEffect, useState, useMemo } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTemplateStore } from '../../lib/stores/templates';
import { usePlanStore } from '../../lib/stores/plan';
import { generateSignatureHTML } from '../../lib/html-generator';
import { UpgradePrompt } from '../../lib/components/UpgradePrompt';
import { classifyRouteError, emitRouteEvent } from '../../lib/analytics/route-events';
import { Text, Card, Button, Divider, ScreenHeader, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

export default function TemplatePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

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

  useEffect(() => {
    if (!id) return;
    emitRouteEvent({ name: 'template_detail_view', route: '/template/[id]', entityId: id });
  }, [id]);

  // Generate a plain-text HTML preview snippet (first 200 chars of raw HTML)
  const htmlSnippet = useMemo(() => {
    if (!template) return '';
    const result = generateSignatureHTML(template.config);
    return result.html.slice(0, 200).trim();
  }, [template]);

  const handleUseTemplate = async () => {
    if (!template) return;

    if (template.isPremium && !canAccessPremium()) {
      setUpgradeVisible(true);
      return;
    }

    setApplying(true);
    setError(null);
    emitRouteEvent({ name: 'template_use_submit', route: '/template/[id]', entityId: template.id });
    try {
      const newId = await applyTemplate(template.id);
      emitRouteEvent({
        name: 'template_use_success',
        route: '/template/[id]',
        entityId: template.id,
      });
      router.replace(`/editor/${newId}`);
    } catch (err) {
      setApplying(false);
      const message = err instanceof Error ? err.message : 'Failed to apply template';
      emitRouteEvent({
        name: 'template_use_failure',
        route: '/template/[id]',
        entityId: template.id,
        errorCode: classifyRouteError(message),
      });
      setError(message);
    }
  };

  const handleBrowseFree = () => {
    setUpgradeVisible(false);
    goBackOrFallback(router, '/templates');
  };

  // Loading / not found states
  if (!template) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title={templatesLoading ? 'LOADING...' : 'TEMPLATE'}
          showBack
          fallbackHref="/templates"
        />
        <View style={styles.centered}>
          {templatesLoading ? (
            <ActivityIndicator size="large" color={colors.fg} />
          ) : (
            <StatusBanner
              variant="info"
              eyebrow="Template unavailable"
              title="This template could not be found"
              body="Go back to the gallery and choose another layout or refresh the template list."
              actionLabel="BACK TO GALLERY"
              onAction={() => {
                goBackOrFallback(router, '/templates');
              }}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const blockCount = template.config.blocks.filter((b) => b.enabled).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title={template.name.toUpperCase()} showBack fallbackHref="/templates" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
      >
        {/* Category + premium label */}
        <View style={styles.metaRow}>
          <Text variant="caption" color={colors.coral}>
            {template.category.toUpperCase()}
            {template.isPremium ? ' · PREMIUM' : ''}
          </Text>
        </View>

        <Divider />

        {/* HTML preview card */}
        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            HTML PREVIEW
          </Text>
          <Card padding={spacing.md}>
            <Text variant="mono" color={colors.fgSecondary} numberOfLines={8}>
              {htmlSnippet}
              {htmlSnippet.length >= 200 ? '…' : ''}
            </Text>
          </Card>
        </View>

        <Divider />

        {/* Template details */}
        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            DETAILS
          </Text>
          <View style={styles.detailRow}>
            <Text variant="caption" color={colors.fgSecondary}>
              LAYOUT
            </Text>
            <Text variant="title" color={colors.fg}>
              {template.config.layout.toUpperCase()}
            </Text>
          </View>
          <Divider />
          <View style={styles.detailRow}>
            <Text variant="caption" color={colors.fgSecondary}>
              BLOCKS
            </Text>
            <Text variant="title" color={colors.fg}>
              {blockCount}
            </Text>
          </View>
          {template.industry && (
            <>
              <Divider />
              <View style={styles.detailRow}>
                <Text variant="caption" color={colors.fgSecondary}>
                  INDUSTRY
                </Text>
                <Text variant="title" color={colors.fg}>
                  {template.industry.toUpperCase()}
                </Text>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Action bar */}
      <View style={styles.actionBar}>
        {error ? (
          <StatusBanner
            variant="error"
            eyebrow="Apply issue"
            title="Template apply failed"
            body={error}
          />
        ) : null}
        <Button
          label="USE TEMPLATE"
          onPress={handleUseTemplate}
          mode="primary"
          fullWidth
          disabled={applying || planLoading}
        />
      </View>

      <UpgradePrompt
        visible={upgradeVisible}
        templateName={template.name}
        onDismiss={() => setUpgradeVisible(false)}
        onBrowseFree={handleBrowseFree}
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  scroll: {
    flex: 1,
  },
  scrollInner: {
    paddingBottom: spacing.xl,
  },
  metaRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sectionLabel: {
    marginBottom: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  actionBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: spacing.sm,
  },
});
