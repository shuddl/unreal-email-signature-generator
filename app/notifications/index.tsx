import { useCallback, useEffect } from 'react';
import { View, FlatList, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotificationStore } from '../../lib/stores/notifications';
import type { NotificationRecord } from '../../lib/types/notification';
import { ScreenHeader, Text, Divider, Button } from '../../components/ui';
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

export default function NotificationsScreen() {
  const router = useRouter();
  const {
    notifications,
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
        void markRead(item.id);
      }
      if (item.actionUrl) {
        router.push(item.actionUrl as '/');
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
          onPress: () => {
            void deleteNotification(item.id);
          },
        },
      ]);
    },
    [deleteNotification]
  );

  const handleClearAll = useCallback(() => {
    Alert.alert('Clear All', 'Mark all notifications as read?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', onPress: () => void markAllRead() },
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
          <View style={styles.rowInner}>
            <Text
              variant="body"
              color={colors.fg}
              style={!item.isRead ? styles.boldTitle : undefined}
            >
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
    [handleLongPress, handlePress]
  );

  if (isLoading && notifications.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title="NOTIFICATIONS"
          showBack
          fallbackHref="/settings"
          action={{ label: 'CLEAR ALL', onPress: handleClearAll }}
        />
        <Divider />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary}>
            LOADING NOTIFICATIONS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title="NOTIFICATIONS"
          showBack
          fallbackHref="/settings"
          action={{ label: 'CLEAR ALL', onPress: handleClearAll }}
        />
        <Divider />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Notifications failed to load"
          body="We could not restore your inbox. Retry to load unread alerts, system updates, and action links."
          actionLabel="RETRY NOTIFICATIONS"
          onAction={() => {
            void loadNotifications();
          }}
        />
      </SafeAreaView>
    );
  }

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
              showBack
              fallbackHref="/settings"
              action={{ label: 'CLEAR ALL', onPress: handleClearAll }}
            />
            <Divider />
          </>
        }
        ListEmptyComponent={
          isLoading ? null : (
            <RouteStatePanel
              eyebrow="All clear"
              title="No notifications right now"
              body="There is nothing waiting for your attention right now. Open automations to review what can generate the next useful alert."
              actionLabel="OPEN AUTOMATIONS"
              onAction={() => router.push('/automations')}
            />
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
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
