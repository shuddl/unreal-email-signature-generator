import { useEffect, useCallback, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, TouchableOpacity, ActivityIndicator, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVersionStore } from '../../../lib/stores/versions';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { VersionRecord } from '../../../lib/types/template';

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  error: '#FF4D6A',
  primary: '#7C3AED',
  white: '#FFFFFF',
} as const;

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
      <View style={styles.card}>
        <View style={styles.cardContent}>
          <View style={styles.cardInfo}>
            <Text style={styles.versionTitle}>v{item.version}</Text>
            <Text style={styles.versionDate}>{formatDate(item.createdAt)}</Text>
            {item.changeSummary ? (
              <Text style={styles.versionSummary}>{item.changeSummary}</Text>
            ) : null}
          </View>
          <TouchableOpacity
            style={[styles.restoreBtn, restoring !== null && styles.restoreBtnDisabled]}
            onPress={() => handleRestore(item)}
            disabled={restoring !== null}
            accessibilityLabel={`Restore version ${item.version}`}
          >
            {restoring === item.id ? (
              <ActivityIndicator size="small" color={C.primary} />
            ) : (
              <Text style={styles.restoreBtnText}>Restore</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    ),
    [handleRestore, restoring]
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Go back">
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Version History</Text>
        <View style={styles.backBtn} />
      </View>

      {isLoading && versions.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : versions.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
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

      {snackMessage ? (
        <View style={styles.snackbar}>
          <Text style={styles.snackbarText}>{snackMessage}</Text>
          <TouchableOpacity onPress={() => setSnackMessage('')}>
            <Text style={styles.snackbarDismiss}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { width: 60 },
  backText: { color: C.primary, fontSize: 15 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  errorText: { color: C.error, fontSize: 15, textAlign: 'center' },
  emptyText: { color: C.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  list: { padding: spacing.md },
  card: {
    backgroundColor: C.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: spacing.sm,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  cardInfo: { flex: 1, marginRight: spacing.md },
  versionTitle: { fontSize: 15, fontWeight: '600', color: C.text },
  versionDate: { fontSize: 12, color: C.textMuted, marginTop: 2 },
  versionSummary: { fontSize: 13, color: C.text, marginTop: spacing.xs },
  restoreBtn: {
    borderWidth: 1,
    borderColor: C.primary,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minWidth: 72,
    alignItems: 'center',
  },
  restoreBtnDisabled: { opacity: 0.4 },
  restoreBtnText: { color: C.primary, fontSize: 13, fontWeight: '600' },
  snackbar: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: C.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  snackbarText: { color: C.text, fontSize: 14, flex: 1 },
  snackbarDismiss: { color: C.primary, fontSize: 16, marginLeft: spacing.sm },
});
