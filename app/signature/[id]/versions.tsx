import { useEffect, useCallback, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Appbar,
  Button,
  Card,
  Text,
  ActivityIndicator,
  Snackbar,
  useTheme,
} from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVersionStore } from '../../../lib/stores/versions';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { VersionRecord } from '../../../lib/types/template';

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function VersionHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  const versions = useVersionStore((s) => s.versions);
  const isLoading = useVersionStore((s) => s.isLoading);
  const error = useVersionStore((s) => s.error);
  const loadVersions = useVersionStore((s) => s.loadVersions);
  const rollbackToVersion = useVersionStore((s) => s.rollbackToVersion);

  const [restoring, setRestoring] = useState<string | null>(null);
  const [snackMessage, setSnackMessage] = useState('');

  useEffect(() => {
    if (id) loadVersions(id);
  }, [id, loadVersions]);

  const handleRestore = useCallback(
    (version: VersionRecord) => {
      Alert.alert(
        'Restore Version',
        `Restore to v${version.version}? This creates a new version with the old config.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: async () => {
              if (!id) return;
              setRestoring(version.id);
              try {
                await rollbackToVersion(id, version.id);
                await loadVersions(id);
                setSnackMessage(`Restored to v${version.version}`);
              } catch {
                setSnackMessage('Failed to restore version');
              }
              setRestoring(null);
            },
          },
        ]
      );
    },
    [id, rollbackToVersion, loadVersions]
  );

  const renderItem = useCallback(
    ({ item }: { item: VersionRecord }) => (
      <Card style={[styles.card, { backgroundColor: theme.colors.surface }]} mode="outlined">
        <View style={styles.cardContent}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium">v{item.version}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {formatDate(item.createdAt)}
            </Text>
            {item.changeSummary && (
              <Text
                variant="bodyMedium"
                style={{ color: theme.colors.onSurface, marginTop: spacing.xs }}
              >
                {item.changeSummary}
              </Text>
            )}
          </View>
          <Button
            mode="outlined"
            compact
            onPress={() => handleRestore(item)}
            loading={restoring === item.id}
            disabled={restoring !== null}
          >
            Restore
          </Button>
        </View>
      </Card>
    ),
    [theme, handleRestore, restoring]
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Version History" />
      </Appbar.Header>

      {isLoading && versions.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={{ color: theme.colors.error }}>{error}</Text>
        </View>
      ) : versions.length === 0 ? (
        <View style={styles.centered}>
          <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            No version history yet. Versions are saved each time you edit.
          </Text>
        </View>
      ) : (
        <FlatList
          data={versions}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}

      <Snackbar visible={!!snackMessage} onDismiss={() => setSnackMessage('')} duration={3000}>
        {snackMessage}
      </Snackbar>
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
  list: {
    padding: spacing.md,
  },
  card: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  cardInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
});
