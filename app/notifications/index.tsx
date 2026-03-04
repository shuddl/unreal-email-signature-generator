import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { Text, Card, IconButton, Appbar, ActivityIndicator, Snackbar } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useNotificationStore } from '../../lib/stores/notifications';
import type { NotificationRecord } from '../../lib/types/notification';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

const TYPE_ICONS: Record<string, string> = {
  low_ctr: 'trending-down',
  high_performer: 'trending-up',
  ab_winner: 'trophy-outline',
  stale_signature: 'clock-alert-outline',
  dead_link: 'link-off',
  weekly_report: 'chart-bar',
  seasonal_banner: 'weather-sunny',
  system: 'information-outline',
};

export default function NotificationsScreen() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    loadNotifications,
    markRead,
    markAllRead,
    deleteNotification,
  } = useNotificationStore();

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handlePress = useCallback(
    (item: NotificationRecord) => {
      if (!item.isRead) {
        markRead(item.id);
      }
      if (item.actionUrl) {
        router.push(item.actionUrl as any);
      }
    },
    [markRead, router]
  );

  const handleDelete = useCallback(
    (id: string, title: string) => {
      Alert.alert('Delete Notification', `Remove "${title}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteNotification(id) },
      ]);
    },
    [deleteNotification]
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationRecord }) => (
      <Card
        style={[styles.card, !item.isRead && styles.unreadCard]}
        mode="outlined"
        onPress={() => handlePress(item)}
        onLongPress={() => handleDelete(item.id, item.title)}
      >
        <Card.Content style={styles.cardContent}>
          <View style={styles.cardRow}>
            <IconButton
              icon={TYPE_ICONS[item.type] ?? 'bell-outline'}
              size={20}
              style={styles.typeIcon}
            />
            <View style={styles.textArea}>
              <Text variant="titleSmall" style={!item.isRead ? styles.unreadTitle : undefined}>
                {item.title}
              </Text>
              {item.body && (
                <Text variant="bodySmall" style={styles.body} numberOfLines={2}>
                  {item.body}
                </Text>
              )}
              <Text variant="labelSmall" style={styles.time}>
                {formatTime(item.createdAt)}
              </Text>
            </View>
            {!item.isRead && <View style={styles.unreadDot} />}
          </View>
        </Card.Content>
      </Card>
    ),
    [handlePress, handleDelete]
  );

  if (isLoading && notifications.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Notifications" />
        {unreadCount > 0 && <Appbar.Action icon="email-check-outline" onPress={markAllRead} />}
      </Appbar.Header>

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyLarge">No notifications</Text>
            <Text variant="bodySmall" style={styles.emptyHint}>
              Automation alerts will appear here
            </Text>
          </View>
        }
      />

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: spacing.md, paddingBottom: spacing.xxl },
  card: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  unreadCard: { borderLeftWidth: 3, borderLeftColor: appTheme.colors.accent },
  cardContent: { paddingVertical: spacing.xs },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  typeIcon: { margin: 0 },
  textArea: { flex: 1, marginLeft: spacing.xs },
  unreadTitle: { fontWeight: '700' },
  body: { color: appTheme.colors.textSecondary, marginTop: 2 },
  time: { color: appTheme.colors.textTertiary, marginTop: spacing.xs },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: appTheme.colors.accent,
    marginLeft: spacing.sm,
  },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyHint: { color: appTheme.colors.textSecondary, marginTop: spacing.xs },
});
