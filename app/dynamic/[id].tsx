import { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { useSignatureStore } from '../../lib/stores/signatures';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { colors, spacing } from '../../lib/constants/design';

export default function DynamicBlockDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, deleteBlock, assignToSignature } = useDynamicBlockStore();
  const { signatures } = useSignatureStore();
  const [assignMenuOpen, setAssignMenuOpen] = useState(false);

  const block = blocks.find((b) => b.id === id);

  const handleAssign = useCallback(
    async (signatureId: string | null) => {
      if (!block) return;
      setAssignMenuOpen(false);
      await assignToSignature(block.id, signatureId);
    },
    [block, assignToSignature]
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
          router.back();
        },
      },
    ]);
  }, [block, deleteBlock, router]);

  if (!block) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScreenHeader title="DYNAMIC BLOCK" showBack={true} />
        <Divider />
        <View style={styles.centered}>
          <Text variant="headline" color={colors.fg}>
            NOT FOUND
          </Text>
          <Text variant="body" color={colors.fgSecondary}>
            This dynamic block does not exist.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;
  const config = block.config as Record<string, unknown>;

  const linkedSig = signatures.find((s) => s.id === block.signatureId);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="DYNAMIC BLOCK" showBack={true} />
      <Divider />

      <ScrollView contentContainerStyle={styles.content}>

        {/* Block type badge */}
        <View style={styles.typeBadge}>
          <Text variant="caption" color={colors.coral} style={styles.typeText}>
            {typeLabel.toUpperCase()}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>
            TTL: {block.cacheTtl}S
          </Text>
        </View>

        <Divider />

        {/* Configuration */}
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

        {/* Signature link */}
        <View style={styles.section}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            LINKED SIGNATURE
          </Text>

          {linkedSig ? (
            <Text variant="body">{linkedSig.name}</Text>
          ) : (
            <Text variant="body" color={colors.fgSecondary}>
              Not linked to any signature
            </Text>
          )}

          {/* Assign toggle */}
          <Pressable
            onPress={() => setAssignMenuOpen((v) => !v)}
            style={styles.assignToggle}
            accessibilityRole="button"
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
                    onPress={() => handleAssign(null)}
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
              {signatures.map((sig) => (
                <Pressable
                  key={sig.id}
                  onPress={() => handleAssign(sig.id)}
                  style={styles.menuItem}
                  accessibilityRole="button"
                >
                  <Text
                    variant="body"
                    color={sig.id === block.signatureId ? colors.coral : colors.fg}
                  >
                    {sig.name}
                  </Text>
                </Pressable>
              ))}
              {signatures.length === 0 && (
                <Text variant="caption" color={colors.fgSecondary} style={styles.menuItem}>
                  NO SIGNATURES YET
                </Text>
              )}
            </Card>
          )}
        </View>

        <Divider />

        {/* Actions */}
        <View style={styles.actions}>
          <Button
            label="EDIT BLOCK"
            onPress={() => router.push(`/dynamic/edit?id=${block.id}`)}
            mode="ghost"
          />
          <Button
            label="DELETE BLOCK"
            onPress={handleDelete}
            mode="destructive"
          />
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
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
    paddingVertical: spacing.xs,
  },
  assignMenu: {
    gap: 0,
  },
  menuItem: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  actions: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
