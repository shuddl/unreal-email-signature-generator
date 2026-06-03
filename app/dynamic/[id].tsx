import { useCallback, useState, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Alert, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { useSignatureStore } from '../../lib/stores/signatures';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { colors, spacing, radius, touchTarget } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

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
        <Button label={actionLabel} onPress={onAction} mode="primary" />
      </View>
    </View>
  );
}

export default function DynamicBlockDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, deleteBlock, assignToSignature } = useDynamicBlockStore();
  const { signatures, loadSignatures } = useSignatureStore();
  const [assignMenuOpen, setAssignMenuOpen] = useState(false);

  const block = blocks.find((entry) => entry.id === id);

  useEffect(() => {
    if (!id) return;
    emitRouteEvent({ name: 'dynamic_detail_view', route: '/dynamic/[id]', entityId: id });
  }, [id]);

  useEffect(() => {
    loadSignatures();
  }, [loadSignatures]);

  const handleAssign = useCallback(
    async (signatureId: string | null) => {
      if (!block) return;
      setAssignMenuOpen(false);
      await assignToSignature(block.id, signatureId);
    },
    [assignToSignature, block]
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
          goBackOrFallback(router, '/dynamic');
        },
      },
    ]);
  }, [block, deleteBlock, router]);

  if (!block) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="DYNAMIC BLOCK" showBack={true} fallbackHref="/dynamic" />
        <Divider />
        <RouteStatePanel
          eyebrow="Missing block"
          title="Dynamic block not found"
          body="This live block is no longer available. Return to the block list and choose another block to edit or assign."
          actionLabel="Back to blocks"
          onAction={() => router.replace('/dynamic')}
        />
      </SafeAreaView>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((entry) => entry.value === block.blockType)?.label ?? block.blockType;
  const config = block.config as Record<string, unknown>;
  const linkedSignature = signatures.find((signature) => signature.id === block.signatureId);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="DYNAMIC BLOCK" showBack={true} fallbackHref="/dynamic" />
      <Divider />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.typeBadge}>
          <Text variant="caption" color={colors.coral} style={styles.typeText}>
            {typeLabel.toUpperCase()}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>
            TTL: {block.cacheTtl}S
          </Text>
        </View>

        <Divider />

        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            CONFIGURATION
          </Text>
          <Card padding={spacing.md}>
            {Object.entries(config).map(([key, value]) => (
              <View key={key} style={styles.configRow}>
                <Text variant="caption" color={colors.fgSecondary}>
                  {key.toUpperCase()}
                </Text>
                <Text variant="body" numberOfLines={2}>
                  {String(value)}
                </Text>
              </View>
            ))}
          </Card>
        </View>

        <Divider />

        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            LINKED SIGNATURE
          </Text>

          {linkedSignature ? (
            <Text variant="body">{linkedSignature.name}</Text>
          ) : (
            <Text variant="body" color={colors.fgSecondary}>
              Not linked to any signature
            </Text>
          )}

          <Pressable
            onPress={() => setAssignMenuOpen((open) => !open)}
            style={styles.assignToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: assignMenuOpen }}
          >
            <Text variant="caption" color={colors.coral}>
              {block.signatureId ? 'CHANGE SIGNATURE' : 'ASSIGN TO SIGNATURE'}
            </Text>
          </Pressable>

          {assignMenuOpen && (
            <Card padding={spacing.sm} style={styles.assignMenu}>
              {block.signatureId && (
                <>
                  <Pressable
                    onPress={() => {
                      void handleAssign(null);
                    }}
                    style={styles.menuItem}
                    accessibilityRole="button"
                  >
                    <Text variant="body" color={colors.coral}>
                      Unlink
                    </Text>
                  </Pressable>
                  <Divider />
                </>
              )}
              {signatures.map((signature) => (
                <Pressable
                  key={signature.id}
                  onPress={() => {
                    void handleAssign(signature.id);
                  }}
                  style={styles.menuItem}
                  accessibilityRole="button"
                >
                  <Text
                    variant="body"
                    color={signature.id === block.signatureId ? colors.coral : colors.fg}
                  >
                    {signature.name}
                  </Text>
                </Pressable>
              ))}
              {signatures.length === 0 && (
                <View style={styles.emptyAssignState}>
                  <Text variant="caption" color={colors.fgSecondary}>
                    NO SIGNATURES YET
                  </Text>
                  <Text variant="body" color={colors.fgSecondary} style={styles.emptyAssignBody}>
                    Create a signature first, then come back here to attach this live block.
                  </Text>
                  <View style={styles.emptyAssignActionWrap}>
                    <Button
                      label="OPEN SIGNATURE SETUP"
                      onPress={() => router.push('/setup')}
                      mode="primary"
                    />
                  </View>
                </View>
              )}
            </Card>
          )}
        </View>

        <Divider />

        <View style={styles.actions}>
          <Button
            label="EDIT BLOCK"
            onPress={() => router.push(`/dynamic/edit?id=${block.id}`)}
            mode="ghost"
          />
          <Button label="DELETE BLOCK" onPress={handleDelete} mode="destructive" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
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
  content: {
    paddingBottom: spacing.xxl,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  typeText: {
    letterSpacing: 2,
  },
  section: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    letterSpacing: 1.5,
  },
  configRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  assignToggle: {
    minHeight: touchTarget.min,
    paddingVertical: spacing.xs,
    justifyContent: 'center',
  },
  assignMenu: {
    gap: 0,
  },
  menuItem: {
    minHeight: touchTarget.min,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
  },
  emptyAssignState: {
    gap: spacing.sm,
    padding: spacing.sm,
  },
  emptyAssignBody: {
    maxWidth: 280,
  },
  emptyAssignActionWrap: {
    marginTop: spacing.xs,
  },
  actions: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
