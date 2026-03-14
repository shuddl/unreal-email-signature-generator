import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVersionStore } from '../../../lib/stores/versions';
import type { VersionRecord } from '../../../lib/types/template';
import { Button, Card, EmptyState, ScreenHeader, Text } from '../../../components/ui';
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
  const [notice, setNotice] = useState<string | null>(null);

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

      Alert.alert(
        'Restore Version',
        `Restore to v${version.version}? This creates a new latest version.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: async () => {
              if (!id) return;
              setRestoringId(version.id);
              try {
                await rollbackToVersion(id, version.id);
                await loadVersions(id);
                setNotice(`RESTORED TO V${version.version}.`);
              } catch {
                setNotice('FAILED TO RESTORE VERSION.');
              } finally {
                setRestoringId(null);
              }
            },
          },
        ]
      );
    },
    [id, restoringId, rollbackToVersion, loadVersions]
  );

  if (!id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="VERSION HISTORY" showBack />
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
        <ScreenHeader title="VERSION HISTORY" showBack />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && versions.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="VERSION HISTORY" showBack />
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral} style={styles.centerText}>
            {error.toUpperCase()}
          </Text>
          <Button label="RETRY" mode="ghost" onPress={handleRetry} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="VERSION HISTORY" showBack />

      {notice ? (
        <View style={styles.notice}>
          <Text variant="caption" color={colors.coral}>
            {notice}
          </Text>
        </View>
      ) : null}

      {error && versions.length > 0 ? (
        <View style={styles.notice}>
          <Text variant="caption" color={colors.coral}>
            {error.toUpperCase()}
          </Text>
        </View>
      ) : null}

      {versions.length === 0 ? (
        <EmptyState
          message={'NO VERSION\nHISTORY.'}
          actionLabel="REFRESH"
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
});
