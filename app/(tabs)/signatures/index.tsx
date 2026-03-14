import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Alert,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { useInstallStore } from '../../../lib/stores/install';
import { Text, Button, Divider, EmptyState, ScreenHeader } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import type { SignatureRecord } from '../../../lib/stores/signatures';

// Assumption: per-signature opens/clicks are not exposed at list level — show 0.
// When a dedicated per-signature analytics endpoint is added, replace with real values.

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
      <Text variant="headline" color={colors.fg} style={styles.routeStateTitle}>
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

export default function SignaturesScreen() {
  const router = useRouter();
  const { signatures, isLoading, error, loadSignatures, createSignature, deleteSignature } =
    useSignatureStore();
  const copySignatureHTML = useInstallStore((s) => s.copySignatureHTML);

  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const bottomSheetRef = useRef<BottomSheet>(null);

  useEffect(() => {
    loadSignatures();
  }, [loadSignatures]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSignatures();
    setRefreshing(false);
  }, [loadSignatures]);

  const handleCreate = useCallback(async () => {
    try {
      const id = await createSignature();
      router.push(`/editor/${id}`);
    } catch {
      // error is set in the store
    }
  }, [createSignature, router]);

  const openSheet = useCallback((id: string) => {
    setSelectedId(id);
    bottomSheetRef.current?.expand();
  }, []);

  const closeSheet = useCallback(() => {
    bottomSheetRef.current?.close();
    setSelectedId(null);
  }, []);

  const handleSheetEdit = useCallback(() => {
    if (!selectedId) return;
    closeSheet();
    router.push(`/editor/${selectedId}`);
  }, [selectedId, closeSheet, router]);

  const handleSheetCopyHTML = useCallback(() => {
    if (!selectedId) return;
    closeSheet();
    copySignatureHTML(selectedId);
  }, [selectedId, closeSheet, copySignatureHTML]);

  const handleSheetVersionHistory = useCallback(() => {
    if (!selectedId) return;
    closeSheet();
    router.push(`/signature/${selectedId}/versions`);
  }, [selectedId, closeSheet, router]);

  const handleSheetInstall = useCallback(() => {
    if (!selectedId) return;
    closeSheet();
    router.push(`/signature/${selectedId}/install`);
  }, [selectedId, closeSheet, router]);

  const handleSheetDelete = useCallback(() => {
    if (!selectedId) return;
    const sig = signatures.find((s) => s.id === selectedId);
    closeSheet();
    Alert.alert(
      'Delete Signature',
      `Delete "${sig?.name ?? 'this signature'}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSignature(selectedId) },
      ]
    );
  }, [selectedId, signatures, closeSheet, deleteSignature]);

  const renderItem = useCallback(
    ({ item }: { item: SignatureRecord }) => (
      <Pressable
        onPress={() => router.push(`/editor/${item.id}`)}
        onLongPress={() => openSheet(item.id)}
        accessibilityLabel={`Signature ${item.name}, tap to edit, long press for options`}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      >
        <Text variant="title" color={colors.fg}>
          {item.name}
        </Text>
        <Text variant="caption" color={colors.fgSecondary} style={styles.rowSub}>
          v{item.version} · {item.config.blocks.length}{' '}
          {item.config.blocks.length === 1 ? 'BLOCK' : 'BLOCKS'}
        </Text>
        {/* Stats row — opens/clicks per-signature requires a dedicated query */}
        <View style={styles.statsRow}>
          <Text variant="caption" color={colors.fgSecondary}>
            0 OPENS
          </Text>
          <Text variant="caption" color={colors.coral} style={styles.dot}>
            {' '}
            ·{' '}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>
            0 CLICKS
          </Text>
        </View>
      </Pressable>
    ),
    [router, openSheet]
  );

  // Loading state — initial load only
  if (isLoading && signatures.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="SIGNATURES" action={{ label: 'NEW', onPress: handleCreate }} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.fg} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            LOADING SIGNATURES...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && signatures.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="SIGNATURES" action={{ label: 'NEW', onPress: handleCreate }} />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Signatures failed to load"
          body="We could not restore your saved signatures. Retry to recover your editor entry points, installs, and version history before creating something new."
          actionLabel="RETRY SIGNATURES"
          onAction={() => {
            void loadSignatures();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="SIGNATURES" action={{ label: 'NEW', onPress: handleCreate }} />

      {signatures.length === 0 ? (
        <EmptyState
          message={'NOTHING\nHERE YET.'}
          actionLabel="CREATE SIGNATURE"
          onAction={handleCreate}
        />
      ) : (
        <FlatList
          data={signatures}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ItemSeparatorComponent={Divider}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      )}

      {/* Bottom action buttons */}
      <View style={styles.bottomBar}>
        <Button
          label="NEW SIGNATURE"
          onPress={handleCreate}
          mode="ghost"
          fullWidth={false}
        />
        <Button
          label="AI GENERATE"
          onPress={() => router.push('/signatures/ai-generate')}
          mode="ghost"
          fullWidth={false}
        />
      </View>

      {/* Long-press bottom sheet */}
      <BottomSheet
        ref={bottomSheetRef}
        index={-1}
        snapPoints={['40%']}
        enablePanDownToClose
        onClose={() => setSelectedId(null)}
        backgroundStyle={styles.sheetBackground}
        handleIndicatorStyle={styles.sheetHandle}
      >
        <BottomSheetView style={styles.sheetContent}>
          <Pressable onPress={handleSheetEdit} style={styles.sheetAction}>
            <Text variant="title" color={colors.fg}>
              EDIT
            </Text>
          </Pressable>
          <Divider />
          <Pressable onPress={handleSheetCopyHTML} style={styles.sheetAction}>
            <Text variant="title" color={colors.fg}>
              COPY HTML
            </Text>
          </Pressable>
          <Divider />
          <Pressable onPress={handleSheetVersionHistory} style={styles.sheetAction}>
            <Text variant="title" color={colors.fg}>
              VERSION HISTORY
            </Text>
          </Pressable>
          <Divider />
          <Pressable onPress={handleSheetInstall} style={styles.sheetAction}>
            <Text variant="title" color={colors.fg}>
              INSTALL
            </Text>
          </Pressable>
          <Divider />
          <Pressable onPress={handleSheetDelete} style={styles.sheetAction}>
            <Text variant="title" color={colors.coral}>
              DELETE
            </Text>
          </Pressable>
        </BottomSheetView>
      </BottomSheet>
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
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  loadingLabel: {
    letterSpacing: 0.6,
  },
  list: {
    paddingBottom: spacing.xl,
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bg,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowSub: {
    marginTop: spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  dot: {
    // coral dot between stats
  },
  bottomBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  // Bottom sheet
  sheetBackground: {
    backgroundColor: colors.bg,
    borderWidth: 0.5,
    borderColor: colors.border,
    borderRadius: 0,
  },
  sheetHandle: {
    backgroundColor: colors.border,
  },
  sheetContent: {
    flex: 1,
    paddingTop: spacing.sm,
  },
  sheetAction: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  routeStateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  routeStateTitle: {
    marginBottom: spacing.sm,
  },
  routeStateBody: {
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
  },
});
