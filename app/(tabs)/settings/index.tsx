import { useState, useCallback, useEffect } from 'react';
import { View, Pressable, ScrollView, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { useAccountStore } from '../../../lib/stores/account';
import { ScreenHeader, Text, Button, Divider, StatusBanner, Card } from '../../../components/ui';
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

function PreferenceRow({
  label,
  description,
  value,
  disabled,
  onPress,
}: {
  label: string;
  description: string;
  value: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.preferenceRow,
        pressed && !disabled ? styles.preferenceRowPressed : null,
      ]}
    >
      <View style={styles.preferenceCopy}>
        <Text variant="title" color={colors.fg}>
          {label}
        </Text>
        <Text variant="body" color={colors.fgSecondary} style={styles.preferenceDescription}>
          {description}
        </Text>
      </View>
      <View
        style={[
          styles.switchTrack,
          value ? styles.switchTrackOn : null,
          disabled ? styles.switchTrackDisabled : null,
        ]}
      >
        <View style={[styles.switchThumb, value ? styles.switchThumbOn : null]} />
      </View>
    </Pressable>
  );
}

function SurfaceRow({
  title,
  subtitle,
  rightText,
  onPress,
  isLast,
}: {
  title: string;
  subtitle?: string;
  rightText?: string;
  onPress?: () => void;
  isLast: boolean;
}) {
  const content = (
    <View style={styles.surfaceRow}>
      <View style={styles.surfaceCopy}>
        <Text variant="title" color={colors.fg}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" color={colors.fgSecondary} style={styles.surfaceSubtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightText ? (
        <Text variant="caption" color={colors.fgSecondary} style={styles.surfaceMeta}>
          {rightText}
        </Text>
      ) : (
        <Text variant="caption" color={colors.fgSecondary} style={styles.surfaceMeta}>
          →
        </Text>
      )}
    </View>
  );

  return (
    <>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${subtitle ?? 'Open surface'}`}
          onPress={onPress}
          style={({ pressed }) => [pressed ? styles.surfaceRowPressed : null]}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
      {!isLast ? <Divider /> : null}
    </>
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

    const loaded =
      typeof data?.notification_preferences === 'object' && data.notification_preferences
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

  const {
    deleteAccount,
    isDeleting: isDeletingAccount,
    error: deleteAccountError,
  } = useAccountStore();

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account and all of your signatures, banners, and analytics. This cannot be undone. Cancel any active subscription in the App Store first.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const ok = await deleteAccount();
            if (ok) {
              router.replace('/(auth)/login');
            }
          },
        },
      ]
    );
  }, [deleteAccount, router]);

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

        <View style={styles.heroWrap}>
          <Card padding={spacing.lg}>
            <Text variant="caption" color={colors.coral}>
              WORKSPACE PROFILE
            </Text>
            <Text variant="headline" color={colors.fg} style={styles.heroTitle}>
              Keep delivery preferences and workspace access aligned.
            </Text>
            <Text variant="body" color={colors.fgSecondary} style={styles.heroBody}>
              Update alert behavior, check connected surfaces, and confirm the account this
              workspace will operate under.
            </Text>
            <Text variant="caption" color={colors.fgSecondary} style={styles.email}>
              {user?.email ?? '—'}
            </Text>
          </Card>
        </View>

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

        <View style={styles.sectionWrap}>
          <Text variant="caption" color={colors.coral}>
            PREFERENCES
          </Text>
          <Card padding={0} style={styles.sectionCard}>
            <PreferenceRow
              label="NOTIFICATIONS"
              description="Product alerts, setup changes, and delivery warnings that need immediate attention."
              value={Boolean(preferences.notifications)}
              disabled={isSaving}
              onPress={toggleNotifications}
            />
            <Divider />
            <PreferenceRow
              label="WEEKLY DIGEST"
              description="Weekly rollup of analytics, automations, and workspace recommendations."
              value={Boolean(preferences.weekly_digest)}
              disabled={isSaving}
              onPress={toggleWeeklyDigest}
            />
          </Card>
        </View>

        <View style={styles.sectionWrap}>
          <Text variant="caption" color={colors.coral}>
            WORKSPACE SURFACES
          </Text>
          <Card padding={0} style={styles.sectionCard}>
            {Features.organizations ? (
              <SurfaceRow
                title="ORGANIZATION"
                subtitle="Team management, member roles, and brand kit controls"
                onPress={() => router.push('/org')}
                isLast={false}
              />
            ) : null}
            {Features.crmIntegrations || Features.calendarIntegration ? (
              <SurfaceRow
                title="INTEGRATIONS"
                subtitle="Connect CRM, Slack, and automation workflows"
                onPress={() => router.push('/integrations')}
                isLast={false}
              />
            ) : null}
            <SurfaceRow
              title="PROFILE"
              subtitle="Edit your name, company, and contact details"
              onPress={() => router.push('/profile')}
              isLast={false}
            />
            <SurfaceRow
              title="NOTIFICATION CENTER"
              subtitle="Review alerts, digests, and recent workspace updates"
              onPress={() => router.push('/notifications')}
              isLast={false}
            />
            <SurfaceRow title="ABOUT" rightText={`v${appVersion}`} isLast={true} />
          </Card>
        </View>

        <View style={styles.sectionWrap}>
          <Text variant="caption" color={colors.coral}>
            ACCOUNT ACCESS
          </Text>
          <Card padding={spacing.lg} style={styles.accountCard}>
            <Text variant="body" color={colors.fgSecondary} style={styles.accountBody}>
              Sign out when this device should no longer manage your signatures, workspace alerts,
              or team settings.
            </Text>
            <View style={styles.signOutWrapper}>
              <Button mode="destructive" label="SIGN OUT" onPress={handleSignOut} fullWidth />
            </View>
          </Card>
        </View>

        <View style={styles.sectionWrap}>
          <Text variant="caption" color={colors.coral}>
            DELETE ACCOUNT
          </Text>
          <Card padding={spacing.lg} style={styles.accountCard}>
            <Text variant="body" color={colors.fgSecondary} style={styles.accountBody}>
              Permanently delete your account and all of your signatures, banners, and analytics.
              This cannot be undone. Cancel any active subscription in the App Store first.
            </Text>
            {deleteAccountError ? (
              <Text variant="caption" color={colors.coral} style={styles.accountBody}>
                {deleteAccountError}
              </Text>
            ) : null}
            <View style={styles.signOutWrapper}>
              <Button
                mode="destructive"
                label={isDeletingAccount ? 'DELETING…' : 'DELETE ACCOUNT'}
                onPress={handleDeleteAccount}
                disabled={isDeletingAccount}
                testID="settings-delete-account"
                fullWidth
              />
            </View>
          </Card>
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
  heroWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  heroTitle: {
    marginTop: spacing.sm,
    maxWidth: 300,
  },
  heroBody: {
    marginTop: spacing.sm,
    maxWidth: 320,
  },
  email: {
    marginTop: spacing.md,
    letterSpacing: 0.8,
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
  sectionWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  sectionCard: {
    marginTop: spacing.xs,
  },
  preferenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  preferenceRowPressed: {
    backgroundColor: colors.bg,
  },
  preferenceCopy: {
    flex: 1,
    minWidth: 0,
  },
  preferenceDescription: {
    marginTop: spacing.xs / 2,
  },
  switchTrack: {
    width: 56,
    height: 32,
    borderWidth: 0.5,
    borderColor: colors.border,
    justifyContent: 'center',
    padding: 4,
    backgroundColor: colors.surface,
  },
  switchTrackOn: {
    borderColor: colors.coral,
    backgroundColor: colors.coralMuted,
  },
  switchTrackDisabled: {
    opacity: 0.5,
  },
  switchThumb: {
    width: 24,
    height: 24,
    backgroundColor: colors.fgSecondary,
    alignSelf: 'flex-start',
  },
  switchThumbOn: {
    backgroundColor: colors.coral,
    alignSelf: 'flex-end',
  },
  surfaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  surfaceRowPressed: {
    backgroundColor: colors.bg,
  },
  surfaceCopy: {
    flex: 1,
    minWidth: 0,
  },
  surfaceSubtitle: {
    marginTop: spacing.xs / 2,
  },
  surfaceMeta: {
    letterSpacing: 0,
  },
  accountCard: {
    marginTop: spacing.xs,
  },
  accountBody: {
    maxWidth: 320,
  },
  signOutWrapper: {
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
