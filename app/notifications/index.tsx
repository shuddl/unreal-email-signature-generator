import { useCallback, useEffect } from 'react';
import { View, FlatList, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotificationStore } from '../../lib/stores/notifications';
import type { NotificationRecord } from '../../lib/types/notification';
import { ScreenHeader, Text, Divider, EmptyState } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { useRouter } from 'expo-router';

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'JUST NOW';
  if (diffMins < 60) return `${diffMins}M AGO`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}H AGO`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}D AGO`;
  return date.toLocaleDateString().toUpperCase();
}

export default function NotificationsScreen() {
  const router = useRouter();
  const {
    notifications,
    isLoading,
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

  const handleLongPress = useCallback(
    (item: NotificationRecord) => {
      Alert.alert('Delete Notification', `Remove this notification?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteNotification(item.id),
        },
      ]);
    },
    [deleteNotification]
  );

  const handleClearAll = useCallback(() => {
    Alert.alert('Clear All', 'Mark all notifications as read?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', onPress: markAllRead },
    ]);
  }, [markAllRead]);

  const renderItem = useCallback(
    ({ item }: { item: NotificationRecord }) => (
      <View>
        <Pressable
          onPress={() => handlePress(item)}
          onLongPress={() => handleLongPress(item)}
          style={({ pressed }) => [
            styles.row,
            !item.isRead && styles.rowUnread,
            pressed && styles.rowPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          accessibilityState={{ selected: !item.isRead }}
        >
          {/* 2px coral left border for unread — applied via borderLeftWidth on the row */}
          <View style={styles.rowInner}>
            <Text variant="body" color={colors.fg} style={!item.isRead ? styles.boldTitle : undefined}>
              {item.title}
            </Text>
            {item.body ? (
              <Text variant="body" color={colors.fgSecondary} numberOfLines={2}>
                {item.body}
              </Text>
            ) : null}
            <Text variant="caption" color={colors.fgSecondary} style={styles.timestamp}>
              {formatTime(item.createdAt)}
            </Text>
          </View>
        </Pressable>
        <Divider />
      </View>
    ),
    [handlePress, handleLongPress]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <>
            <ScreenHeader
              title="NOTIFICATIONS"
              action={{ label: 'CLEAR ALL', onPress: handleClearAll }}
            />
            <Divider />
          </>
        }
        ListEmptyComponent={
          isLoading ? null : (
            <EmptyState message={'ALL\nCLEAR.'} />
          )
        }
        contentContainerStyle={
          notifications.length === 0 ? styles.listContentEmpty : styles.listContent
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  listContentEmpty: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  row: {
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: 'transparent',
  },
  rowUnread: {
    borderLeftColor: colors.coral,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowInner: {
    gap: spacing.xs,
  },
  boldTitle: {
    fontFamily: 'SpaceGrotesk_500Medium',
  },
  timestamp: {
    textAlign: 'right',
  },
});
