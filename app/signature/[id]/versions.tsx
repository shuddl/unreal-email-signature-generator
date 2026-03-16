import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVersionStore } from '../../../lib/stores/versions';
import type { VersionRecord } from '../../../lib/types/template';
import { Button, Card, EmptyState, ScreenHeader, StatusBanner, Text } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function VersionListItem({
  version,
  restoringId,
  onRestore,
}: {
  version: VersionRecord;
  restoringId: string | null;
  onRestore: (version: VersionRecord) => void;
}) {
  const isRestoring = restoringId === version.id;
  return (
    <Card padding={spacing.md}>
      <View style={styles.itemTop}>
        <Text variant="title">V{version.version}</Text>
        <Button
          label={isRestoring ? 'RESTORING...' : 'RESTORE'}
          mode="ghost"
          fullWidth={false}
          onPress={() => onRestore(version)}
          disabled={restoringId !== null}
        />
      </View>
      <Text variant="caption" color={colors.fgSecondary}>
        {formatDate(version.createdAt).toUpperCase()}
      </Text>
      {version.changeSummary ? (
        <Text variant="body" color={colors.fgSecondary} style={styles.summary}>
          {version.changeSummary}
        </Text>
      ) : null}
    </Card>
  );
}

export default function VersionHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const versions = useVersionStore((s) => s.versions);
  const isLoading = useVersionStore((s) => s.isLoading);
  const error = useVersionStore((s) => s.error);
  const loadVersions = useVersionStore((s) => s.loadVersions);
  const rollbackToVersion = useVersionStore((s) => s.rollbackToVersion);

  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    variant: 'success' | 'error';
    title: string;
    body: string;
  } | null>(null);
  const [pendingRestoreVersion, setPendingRestoreVersion] = useState<VersionRecord | null>(null);

  useEffect(() => {
    if (!id) return;
    loadVersions(id);
  }, [id, loadVersions]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleRetry = useCallback(async () => {
    if (!id) return;
    await loadVersions(id);
  }, [id, loadVersions]);

  const handleRestore = useCallback(
    (version: VersionRecord) => {
      if (!id || restoringId) return;
      setPendingRestoreVersion(version);
      setNotice(null);
    },
    [id, restoringId]
  );

  const handleConfirmRestore = useCallback(async () => {
    if (!id || !pendingRestoreVersion) return;

    setRestoringId(pendingRestoreVersion.id);

    try {
      await rollbackToVersion(id, pendingRestoreVersion.id);
      await loadVersions(id);
      setNotice({
        variant: 'success',
        title: 'Version restored',
        body: `We created a fresh latest version from v${pendingRestoreVersion.version}.`,
      });
      setPendingRestoreVersion(null);
    } catch {
      setNotice({
        variant: 'error',
        title: 'Version restore failed',
        body: 'Retry the restore when you are ready. Your current draft was not changed.',
      });
    } finally {
      setRestoringId(null);
    }
  }, [id, pendingRestoreVersion, rollbackToVersion, loadVersions]);

  if (!id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="VERSION HISTORY" showBack fallbackHref="/signatures" />
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral} style={styles.centerText}>
            INVALID SIGNATURE ROUTE.
          </Text>
          <Button
            label="BACK TO SIGNATURES"
            mode="ghost"
            onPress={() => router.replace('/signatures')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading && versions.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="VERSION HISTORY" showBack fallbackHref="/signatures" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary}>
            Loading version history...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && versions.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="VERSION HISTORY" showBack fallbackHref="/signatures" />
        <View style={styles.stateWrap}>
          <StatusBanner
            variant="error"
            eyebrow="History issue"
            title="Version history failed to load"
            body="We could not restore the saved checkpoints for this signature. Retry before rolling back so you do not act on stale history."
            actionLabel="Retry history"
            onAction={() => {
              void handleRetry();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="VERSION HISTORY" showBack fallbackHref="/signatures" />

      {pendingRestoreVersion ? (
        <View style={styles.notice}>
          <StatusBanner
            variant="info"
            eyebrow="Restore version"
            title={`Restore v${pendingRestoreVersion.version} as your latest draft?`}
            body="We will create a fresh latest version from this checkpoint so you can keep iterating without losing history."
          />
          <View style={styles.confirmActions}>
            <Button
              label="Keep current draft"
              mode="secondary"
              fullWidth={false}
              onPress={() => setPendingRestoreVersion(null)}
              disabled={restoringId !== null}
            />
            <Button
              label={restoringId ? 'Restoring...' : 'Restore version'}
              mode="primary"
              fullWidth={false}
              onPress={() => {
                void handleConfirmRestore();
              }}
              disabled={restoringId !== null}
            />
          </View>
        </View>
      ) : null}

      {notice ? (
        <View style={styles.notice}>
          <StatusBanner variant={notice.variant} title={notice.title} body={notice.body} />
        </View>
      ) : null}

      {error && versions.length > 0 ? (
        <View style={styles.notice}>
          <StatusBanner
            variant="error"
            eyebrow="History issue"
            title="Version history may be stale"
            body={error}
            actionLabel="Retry history"
            onAction={() => {
              void handleRetry();
            }}
          />
        </View>
      ) : null}

      {versions.length === 0 ? (
        <EmptyState
          message="No saved checkpoints yet."
          actionLabel="Refresh history"
          onAction={handleRetry}
        />
      ) : (
        <FlatList
          data={versions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <VersionListItem
              version={item}
              restoringId={restoringId}
              onRestore={handleRestore}
            />
          )}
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  stateWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  centerText: {
    textAlign: 'center',
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.sm,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  summary: {
    marginTop: spacing.sm,
  },
  notice: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
