import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, Clipboard, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useSignatureVariantsStore } from '../../lib/stores/signature-variants';
import { useLinkTrackingStore } from '../../lib/stores/link-tracking';
import { Text, ScreenHeader, Card, Stat, Button, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Constants ────────────────────────────────────────────────────────────────

const WORKER_BASE_URL =
  process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL ?? 'https://email-siggy.spencer-1d4.workers.dev';

function buildTrackingLink(slug: string | null): string | null {
  if (!slug) return null;
  return `${WORKER_BASE_URL}/s/${slug}`;
}

// ─── Variant card ─────────────────────────────────────────────────────────────

function VariantCard({
  item,
  clickCount,
  onToggle,
  onDelete,
  onCopy,
}: {
  item: ReturnType<typeof useSignatureVariantsStore.getState>['variants'][number];
  clickCount: number;
  onToggle: (id: string, isActive: boolean) => void;
  onDelete: (id: string, name: string) => void;
  onCopy: (slug: string | null) => void;
}) {
  const winRate = clickCount > 0 ? `${clickCount}` : '0';
  const trackingLink = buildTrackingLink(item.trackingSlug);

  return (
    <Card padding={spacing.md} style={styles.variantCard}>
      {/* Header row */}
      <View style={styles.variantHeader}>
        <Text variant="title" style={styles.variantName} numberOfLines={1}>
          {item.name.toUpperCase()}
        </Text>
        <Text variant="caption" color={item.isActive ? colors.fg : colors.fgSecondary}>
          {item.isActive ? 'ACTIVE' : 'INACTIVE'}
        </Text>
      </View>

      <View style={styles.variantType}>
        <Text variant="caption" color={colors.fgSecondary}>
          {item.variantType.toUpperCase()}
          {item.isControl ? ' · CONTROL' : ''}
        </Text>
      </View>

      {/* Win rate stat */}
      <View style={styles.statRow}>
        <Stat value={winRate} label="WIN RATE" coral />
        <Stat value={`${item.weight ?? 50}%`} label="TRAFFIC" />
      </View>

      {/* Tracking URL */}
      {trackingLink && (
        <View style={styles.trackingRow}>
          <Text
            variant="mono"
            color={colors.fgSecondary}
            numberOfLines={1}
            style={styles.trackingUrl}
          >
            {trackingLink}
          </Text>
        </View>
      )}

      <Divider />

      {/* Actions */}
      <View style={styles.cardActions}>
        {trackingLink && (
          <View style={styles.actionBtn}>
            <Button label="COPY LINK" mode="ghost" onPress={() => onCopy(item.trackingSlug)} />
          </View>
        )}
        <View style={styles.actionBtn}>
          <Button
            label={item.isActive ? 'PAUSE' : 'ACTIVATE'}
            mode="ghost"
            onPress={() => onToggle(item.id, item.isActive)}
          />
        </View>
        <View style={styles.actionBtn}>
          <Button label="DELETE" mode="destructive" onPress={() => onDelete(item.id, item.name)} />
        </View>
      </View>
    </Card>
  );
}

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text variant="caption" color={colors.coral}>
          {eyebrow}
        </Text>
      </View>
      <Text variant="headline" style={styles.routeStateTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>
        {body}
      </Text>
      <View style={styles.routeStateActionWrap}>
        <Button label={actionLabel} mode="primary" onPress={onAction} />
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SignatureLabScreen() {
  const router = useRouter();
  const { variants, isLoading, error, loadVariants, toggleVariant, deleteVariant } =
    useSignatureVariantsStore();
  const { clicks, loadClicksForVariant } = useLinkTrackingStore();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    loadVariants('');
  }, [loadVariants]);

  // Load click counts for all variants
  useEffect(() => {
    variants.forEach((v) => {
      if (v.id && !clicks[v.id]) {
        loadClicksForVariant(v.id).catch(() => {});
      }
    });
  }, [variants, clicks, loadClicksForVariant]);

  const handleCopyLink = useCallback((slug: string | null) => {
    const link = buildTrackingLink(slug);
    if (!link) {
      setNotice('No tracking link');
      return;
    }
    Clipboard.setString(link);
    setNotice('COPIED');
    setTimeout(() => setNotice(null), 2000);
  }, []);

  const handleDelete = useCallback(
    (id: string, name: string) => {
      Alert.alert('Delete Variant', `Delete "${name}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteVariant(id);
          },
        },
      ]);
    },
    [deleteVariant]
  );

  const handleToggle = useCallback(
    async (id: string, currentActive: boolean) => {
      await toggleVariant(id, !currentActive);
    },
    [toggleVariant]
  );

  if (isLoading && variants.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="LAB" showBack={true} fallbackHref="/agent" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && variants.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="LAB" showBack={true} fallbackHref="/agent" />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Signature Lab failed to load"
          body="We could not restore your live variants. Retry to reload the control set, experiment arms, and tracking links."
          actionLabel="Retry lab"
          onAction={() => {
            void loadVariants('');
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="LAB" showBack={true} fallbackHref="/agent" />
      <FlatList
        data={variants}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <RouteStatePanel
            eyebrow="Variant lab"
            title="No signature variants yet"
            body="Your experiment library is empty. Return to the dashboard to build momentum, then come back here once variants are ready to compare."
            actionLabel="Open dashboard"
            onAction={() => router.push('/agent/dashboard')}
          />
        }
        renderItem={({ item }) => {
          const clickData = clicks[item.id];
          const clickCount = clickData?.count ?? 0;
          return (
            <VariantCard
              item={item}
              clickCount={clickCount}
              onToggle={handleToggle}
              onDelete={handleDelete}
              onCopy={handleCopyLink}
            />
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
      {/* Notice toast */}
      {notice && (
        <View style={styles.toast}>
          <Text variant="caption" color={colors.bg}>
            {notice}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateTitle: {
    textAlign: 'center',
  },
  routeStateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.sm,
    width: '100%',
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  variantCard: {
    gap: spacing.sm,
  },
  variantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  variantName: {
    flex: 1,
    marginRight: spacing.sm,
  },
  variantType: {
    marginBottom: spacing.xs,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  trackingRow: {
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  trackingUrl: {
    flex: 1,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
  separator: {
    height: spacing.md,
  },
  toast: {
    position: 'absolute',
    bottom: spacing.xl,
    alignSelf: 'center',
    backgroundColor: colors.fg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
