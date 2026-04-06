import { useState, useCallback, useEffect } from 'react';
import { View, Pressable, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { ScreenHeader, Text, Button, Divider, ListItem, StatusBanner } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import { Features } from '../../../lib/constants/features';

const appVersion = Constants.expoConfig?.version ?? '—';

type NotificationPreferences = {
  notifications: boolean;
  weekly_digest: boolean;
  [key: string]: unknown;
};

const DEFAULT_PREFERENCES: NotificationPreferences = {
  notifications: true,
  weekly_digest: true,
};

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

export default function SettingsScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [preferences, setPreferences] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    variant: 'success' | 'error' | 'info';
    eyebrow: string;
    title: string;
    body: string;
  } | null>(null);

  const loadPreferences = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      setLoadError(null);
      setPreferences(DEFAULT_PREFERENCES);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setStatusBanner(null);

    const { data, error } = await (supabase
      .from('profiles')
      .select('notification_preferences')
      .eq('id', user.id)
      .single() as unknown as Promise<{
      data: { notification_preferences?: unknown } | null;
      error: { message: string } | null;
    }>);

    if (error) {
      setLoadError(error.message);
      setPreferences(DEFAULT_PREFERENCES);
      setIsLoading(false);
      return;
    }

    const loaded = typeof data?.notification_preferences === 'object' && data.notification_preferences
      ? (data.notification_preferences as Record<string, unknown>)
      : {};

    setPreferences({
      ...DEFAULT_PREFERENCES,
      ...loaded,
      notifications: loaded.notifications !== false,
      weekly_digest: loaded.weekly_digest !== false,
    });
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => {
    void loadPreferences();
  }, [loadPreferences]);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const savePreferences = useCallback(
    async (nextPreferences: NotificationPreferences) => {
      if (!user?.id) return;

      setIsSaving(true);
      setStatusBanner(null);

      const { error } = await (supabase
        .from('profiles')
        .update({ notification_preferences: nextPreferences } as unknown as never)
        .eq('id', user.id) as unknown as Promise<{ error: { message: string } | null }>);

      if (error) {
        setStatusBanner({
          variant: 'error',
          eyebrow: 'Save issue',
          title: 'Preferences did not save',
          body: 'Retry before leaving this screen so notifications stay in sync across your devices.',
        });
        setIsSaving(false);
        return;
      }

      setPreferences(nextPreferences);
      setStatusBanner({
        variant: 'success',
        eyebrow: 'Saved',
        title: 'Preferences updated',
        body: 'Your alert and digest settings are now saved to your workspace profile.',
      });
      setIsSaving(false);
    },
    [user?.id]
  );

  const toggleNotifications = useCallback(() => {
    if (isLoading || isSaving) return;
    const nextPreferences = {
      ...preferences,
      notifications: !preferences.notifications,
    };
    void savePreferences(nextPreferences);
  }, [isLoading, isSaving, preferences, savePreferences]);

  const toggleWeeklyDigest = useCallback(() => {
    if (isLoading || isSaving) return;
    const nextPreferences = {
      ...preferences,
      weekly_digest: !preferences.weekly_digest,
    };
    void savePreferences(nextPreferences);
  }, [isLoading, isSaving, preferences, savePreferences]);

  if (!user?.id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="SETTINGS" size="compact" showBack fallbackHref="/config" />
        <Divider />
        <RouteStatePanel
          eyebrow="Auth required"
          title="Sign in required"
          body="Sign in to manage alerts, weekly digests, and account-level preferences."
          actionLabel="GO TO LOGIN"
          onAction={() => {
            router.replace('/(auth)/login');
          }}
        />
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="SETTINGS" size="compact" showBack fallbackHref="/config" />
        <Divider />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            LOADING SETTINGS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="SETTINGS" size="compact" showBack fallbackHref="/config" />
        <Divider />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Settings failed to load"
          body="We could not restore your saved alert preferences. Retry before changing notification behavior."
          actionLabel="RETRY SETTINGS"
          onAction={() => {
            void loadPreferences();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
        <ScreenHeader title="SETTINGS" size="compact" showBack fallbackHref="/config" />
        <Divider />

        {statusBanner ? (
          <View style={styles.statusWrap}>
            <StatusBanner
              variant={statusBanner.variant}
              eyebrow={statusBanner.eyebrow}
              title={statusBanner.title}
              body={statusBanner.body}
            />
          </View>
        ) : null}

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
            accessibilityState={{ checked: preferences.notifications, disabled: isSaving }}
            disabled={isSaving}
            style={[styles.track, preferences.notifications && styles.trackOn]}
          >
            <View style={[styles.thumb, preferences.notifications && styles.thumbOn]} />
          </Pressable>
        </View>
        <Divider />

        {/* Weekly Digest toggle */}
        <View style={styles.toggleRow}>
          <Text variant="title" color={colors.fg}>WEEKLY DIGEST</Text>
          <Pressable
            onPress={toggleWeeklyDigest}
            accessibilityRole="switch"
            accessibilityState={{ checked: preferences.weekly_digest, disabled: isSaving }}
            disabled={isSaving}
            style={[styles.track, preferences.weekly_digest && styles.trackOn]}
          >
            <View style={[styles.thumb, preferences.weekly_digest && styles.thumbOn]} />
          </Pressable>
        </View>
        <Divider />

        {/* Navigation list items */}
        {Features.organizations && (
          <ListItem
            title="ORGANIZATION"
            subtitle="Team management and brand kit"
            onPress={() => router.push('/org')}
            showArrow
          />
        )}
        {(Features.crmIntegrations || Features.calendarIntegration) && (
          <ListItem
            title="INTEGRATIONS"
            subtitle="Connect CRM, Slack, and more"
            onPress={() => router.push('/integrations')}
            showArrow
          />
        )}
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
  statusWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  email: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  loadingLabel: {
    letterSpacing: 0.6,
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
});
