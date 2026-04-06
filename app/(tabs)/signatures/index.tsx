import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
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

function formatUpdatedAt(iso: string) {
  const date = new Date(iso);
  return `Updated ${date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })}`;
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
  const [isDeleteConfirming, setIsDeleteConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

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
    setIsDeleteConfirming(false);
    setSheetError(null);
    bottomSheetRef.current?.expand();
  }, []);

  const closeSheet = useCallback(() => {
    bottomSheetRef.current?.close();
    setSelectedId(null);
    setIsDeleteConfirming(false);
    setSheetError(null);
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
    setSheetError(null);
    setIsDeleteConfirming(true);
  }, [selectedId]);

  const handleConfirmDelete = useCallback(async () => {
    if (!selectedId || isDeleting) return;

    setIsDeleting(true);
    setSheetError(null);

    try {
      await deleteSignature(selectedId);
      closeSheet();
    } catch (deleteError) {
      setSheetError(
        deleteError instanceof Error ? deleteError.message : 'We could not delete this signature.'
      );
    } finally {
      setIsDeleting(false);
    }
  }, [selectedId, isDeleting, deleteSignature, closeSheet]);

  const selectedSignature = selectedId
    ? signatures.find((signature) => signature.id === selectedId) ?? null
    : null;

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
        <View style={styles.rowMeta}>
          <Text variant="caption" color={colors.fgSecondary} style={styles.rowSub}>
            v{item.version}
          </Text>
          <Text variant="caption" color={colors.fgSecondary} style={styles.dot}>
            ·
          </Text>
          <Text variant="caption" color={colors.fgSecondary} style={styles.rowSub}>
            {item.config.blocks.length} {item.config.blocks.length === 1 ? 'block' : 'blocks'}
          </Text>
          <Text variant="caption" color={colors.fgSecondary} style={styles.dot}>
            ·
          </Text>
          <Text variant="caption" color={colors.fgSecondary} style={styles.rowSub}>
            {formatUpdatedAt(item.updatedAt)}
          </Text>
        </View>
        {item.isDefault ? (
          <Text variant="caption" color={colors.coral} style={styles.defaultTag}>
            Default signature
          </Text>
        ) : null}
      </Pressable>
    ),
    [router, openSheet]
  );

  // Loading state — initial load only
  if (isLoading && signatures.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title="SIGNATURES"
          showBack
          fallbackHref="/work"
          action={{ label: 'NEW', onPress: handleCreate }}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.fg} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            Loading your signatures...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && signatures.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title="SIGNATURES"
          showBack
          fallbackHref="/work"
          action={{ label: 'NEW', onPress: handleCreate }}
        />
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
      <ScreenHeader
        title="SIGNATURES"
        showBack
        fallbackHref="/work"
        action={{ label: 'NEW', onPress: handleCreate }}
      />

      {signatures.length === 0 ? (
        <EmptyState
          message="Your first signature starts here."
          actionLabel="Start from blank"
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
          label="Start blank"
          onPress={handleCreate}
          mode="ghost"
          fullWidth={false}
        />
        <Button
          label="Generate with AI"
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
          {isDeleteConfirming && selectedSignature ? (
            <View style={styles.sheetConfirmWrap}>
              <Text variant="caption" color={colors.coral}>
                Remove signature
              </Text>
              <Text variant="title" color={colors.fg} style={styles.sheetConfirmTitle}>
                Delete {selectedSignature.name}?
              </Text>
              <Text variant="body" color={colors.fgSecondary} style={styles.sheetConfirmBody}>
                This removes the draft, install guide, and version history from this workspace.
              </Text>
              {sheetError ? (
                <Text variant="caption" color={colors.coral} style={styles.sheetError}>
                  {sheetError}
                </Text>
              ) : null}
              <View style={styles.sheetConfirmActions}>
                <Button
                  label="Keep it"
                  mode="secondary"
                  fullWidth={false}
                  onPress={() => {
                    setIsDeleteConfirming(false);
                    setSheetError(null);
                  }}
                  disabled={isDeleting}
                />
                <Button
                  label={isDeleting ? 'Deleting...' : 'Delete signature'}
                  mode="destructive"
                  fullWidth={false}
                  onPress={() => {
                    void handleConfirmDelete();
                  }}
                  disabled={isDeleting}
                />
              </View>
            </View>
          ) : (
            <>
              <Pressable
                onPress={handleSheetEdit}
                style={styles.sheetAction}
                accessibilityRole="button"
                accessibilityLabel="Open editor"
              >
                <Text variant="title" color={colors.fg}>
                  Open editor
                </Text>
              </Pressable>
              <Divider />
              <Pressable
                onPress={handleSheetCopyHTML}
                style={styles.sheetAction}
                accessibilityRole="button"
                accessibilityLabel="Copy HTML"
              >
                <Text variant="title" color={colors.fg}>
                  Copy HTML
                </Text>
              </Pressable>
              <Divider />
              <Pressable
                onPress={handleSheetVersionHistory}
                style={styles.sheetAction}
                accessibilityRole="button"
                accessibilityLabel="Version history"
              >
                <Text variant="title" color={colors.fg}>
                  Version history
                </Text>
              </Pressable>
              <Divider />
              <Pressable
                onPress={handleSheetInstall}
                style={styles.sheetAction}
                accessibilityRole="button"
                accessibilityLabel="Install"
              >
                <Text variant="title" color={colors.fg}>
                  Install
                </Text>
              </Pressable>
              <Divider />
              <Pressable
                onPress={handleSheetDelete}
                style={styles.sheetAction}
                accessibilityRole="button"
                accessibilityLabel="Remove signature"
              >
                <Text variant="title" color={colors.coral}>
                  Remove
                </Text>
              </Pressable>
            </>
          )}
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
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
    rowGap: spacing.xs,
    marginTop: spacing.xs,
  },
  dot: {
    marginTop: spacing.xs,
  },
  defaultTag: {
    marginTop: spacing.sm,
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
  sheetConfirmWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  sheetConfirmTitle: {
    marginTop: spacing.sm,
  },
  sheetConfirmBody: {
    marginTop: spacing.sm,
  },
  sheetError: {
    marginTop: spacing.sm,
  },
  sheetConfirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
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
