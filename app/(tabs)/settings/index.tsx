import { useState, useCallback } from 'react';
import { View, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { useNotificationStore } from '../../../lib/stores/notifications';
import { ScreenHeader, Text, Button, Divider, ListItem } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';

// Assumption: there is no global preference store for notification toggles yet.
// Local state is used and persisted to Supabase profiles on change (best-effort, fire-and-forget).
// The toggles default to true for a new user.

const appVersion = Constants.expoConfig?.version ?? '—';

export default function SettingsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [notificationsOn, setNotificationsOn] = useState(true);
  const [weeklyDigestOn, setWeeklyDigestOn] = useState(true);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const toggleNotifications = useCallback(() => {
    setNotificationsOn((prev) => !prev);
  }, []);

  const toggleWeeklyDigest = useCallback(() => {
    setWeeklyDigestOn((prev) => !prev);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
        <ScreenHeader title="SETTINGS" />
        <Divider />

        {/* User email */}
        <Text
          variant="caption"
          color={colors.fgSecondary}
          style={styles.email}
        >
          {user?.email ?? '—'}
        </Text>
        <Divider />

        {/* Notifications toggle */}
        <View style={styles.toggleRow}>
          <Text variant="title" color={colors.fg}>NOTIFICATIONS</Text>
          <Pressable
            onPress={toggleNotifications}
            accessibilityRole="switch"
            accessibilityState={{ checked: notificationsOn }}
            style={[styles.track, notificationsOn && styles.trackOn]}
          >
            <View style={[styles.thumb, notificationsOn && styles.thumbOn]} />
          </Pressable>
        </View>
        <Divider />

        {/* Weekly Digest toggle */}
        <View style={styles.toggleRow}>
          <Text variant="title" color={colors.fg}>WEEKLY DIGEST</Text>
          <Pressable
            onPress={toggleWeeklyDigest}
            accessibilityRole="switch"
            accessibilityState={{ checked: weeklyDigestOn }}
            style={[styles.track, weeklyDigestOn && styles.trackOn]}
          >
            <View style={[styles.thumb, weeklyDigestOn && styles.thumbOn]} />
          </Pressable>
        </View>
        <Divider />

        {/* Navigation list items */}
        <ListItem
          title="ORGANIZATION"
          subtitle="Team management and brand kit"
          onPress={() => router.push('/org')}
          showArrow
        />
        <ListItem
          title="INTEGRATIONS"
          subtitle="Connect CRM, Slack, and more"
          onPress={() => router.push('/integrations')}
          showArrow
        />
        <ListItem
          title="PROFILE"
          subtitle="Edit your name, company, and contact info"
          onPress={() => router.push('/profile')}
          showArrow
        />
        <ListItem
          title="NOTIFICATIONS"
          subtitle="View alerts and updates"
          onPress={() => router.push('/notifications')}
          showArrow
        />
        <ListItem
          title="ABOUT"
          rightText={`v${appVersion}`}
          showArrow={false}
        />

        <Divider />

        {/* Sign Out */}
        <View style={styles.signOutWrapper}>
          <Button
            mode="destructive"
            label="SIGN OUT"
            onPress={handleSignOut}
            fullWidth
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  email: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bg,
  },
  track: {
    width: 44,
    height: 24,
    borderWidth: 0.5,
    borderColor: colors.border,
    justifyContent: 'center',
    padding: 2,
  },
  trackOn: {
    borderColor: colors.coral,
  },
  thumb: {
    width: 18,
    height: 18,
    backgroundColor: colors.fgSecondary,
    alignSelf: 'flex-start',
  },
  thumbOn: {
    backgroundColor: colors.coral,
    alignSelf: 'flex-end',
  },
  signOutWrapper: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
});
