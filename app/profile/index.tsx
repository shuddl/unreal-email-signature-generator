import { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Linking, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../lib/stores/auth';
import { ScreenHeader, Text, Input, Button, Divider, ListItem, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

const PRIVACY_URL = 'https://emailsiggy.app/privacy';
const TERMS_URL = 'https://emailsiggy.app/terms';

interface ProfileData {
  full_name: string;
  email: string;
  company: string;
  title: string;
  phone: string;
  website: string;
  address: string;
}

const EMPTY_PROFILE: ProfileData = {
  full_name: '',
  email: '',
  company: '',
  title: '',
  phone: '',
  website: '',
  address: '',
};

function isMissingProfileError(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? (error as { code?: string }).code : null;
  const message =
    typeof error === 'object' && error !== null ? (error as { message?: string }).message : null;

  return code === 'PGRST116' || (typeof message === 'string' && message.includes('0 rows'));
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

export default function ProfileScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [profile, setProfile] = useState<ProfileData>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    variant: 'error' | 'success' | 'info';
    eyebrow: string;
    title: string;
    body: string;
  } | null>(null);

  const loadProfile = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      setLoadError(null);
      setProfile(EMPTY_PROFILE);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setStatusBanner(null);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, email, company, title, phone, website, address')
        .eq('id', user.id)
        .single();

      if (error) {
        if (isMissingProfileError(error)) {
          setProfile((prev) => ({ ...EMPTY_PROFILE, ...prev, email: user.email ?? '' }));
          return;
        }

        throw error;
      }

      if (data) {
        setProfile({
          full_name: data.full_name ?? '',
          email: data.email ?? user.email ?? '',
          company: data.company ?? '',
          title: data.title ?? '',
          phone: data.phone ?? '',
          website: data.website ?? '',
          address: data.address ?? '',
        });
      } else {
        setProfile((prev) => ({ ...EMPTY_PROFILE, ...prev, email: user.email ?? '' }));
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'We could not load your saved profile fields.';
      setLoadError(message);
      setProfile((prev) => ({ ...EMPTY_PROFILE, ...prev, email: user.email ?? '' }));
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // Load profile on mount
  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const updateField = useCallback((field: keyof ProfileData, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user?.id) return;

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name || null,
          company: profile.company || null,
          title: profile.title || null,
          phone: profile.phone || null,
          website: profile.website || null,
          address: profile.address || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;
      setStatusBanner({
        variant: 'success',
        eyebrow: 'Saved',
        title: 'Profile updated',
        body: 'Your signature setup details are saved and ready to use across the app.',
      });
    } catch {
      setStatusBanner({
        variant: 'error',
        eyebrow: 'Save issue',
        title: 'Profile save failed',
        body: 'We couldn&apos;t save your latest profile edits. Retry before leaving this screen.',
      });
    } finally {
      setIsSaving(false);
    }
  }, [user, profile]);

  const handleChangePassword = useCallback(async () => {
    if (!user?.email) return;
    try {
      await supabase.auth.resetPasswordForEmail(user.email);
      setStatusBanner({
        variant: 'success',
        eyebrow: 'Email sent',
        title: 'Password reset sent',
        body: `Check ${user.email} for a reset link, then return here after updating your password.`,
      });
    } catch {
      setStatusBanner({
        variant: 'error',
        eyebrow: 'Reset issue',
        title: 'Password reset failed',
        body: 'We couldn&apos;t send the reset email right now. Try again in a moment.',
      });
    }
  }, [user]);

  const handleDeleteAccount = useCallback(() => {
    setStatusBanner({
      variant: 'info',
      eyebrow: 'Deletion flow pending',
      title: 'Verified account deletion is not available here yet',
      body: 'Use the privacy policy link below for current data-handling details. Full in-app deletion remains a tracked follow-up.',
    });
  }, []);

  if (!user?.id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="PROFILE" showBack fallbackHref="/settings" />
        <Divider />
        <RouteStatePanel
          eyebrow="Auth required"
          title="Sign in required"
          body="Sign in to manage your account details, password, and legal preferences."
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
        <ScreenHeader title="PROFILE" showBack fallbackHref="/settings" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary} style={styles.loadingLabel}>
            LOADING PROFILE...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="PROFILE" showBack fallbackHref="/settings" />
        <Divider />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Profile failed to load"
          body="We could not restore your saved profile fields. Retry before making account changes so you do not overwrite existing details."
          actionLabel="RETRY PROFILE"
          onAction={() => {
            void loadProfile();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader title="PROFILE" showBack fallbackHref="/settings" />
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

        <View style={styles.fields}>
          <Input
            label="DISPLAY NAME"
            value={profile.full_name}
            onChangeText={(v) => updateField('full_name', v)}
            autoCapitalize="words"
            accessibilityLabel="Display name"
          />

          {/* Email is read-only — shown in fgSecondary via style override */}
          <Input
            label="EMAIL"
            value={profile.email}
            editable={false}
            style={styles.readonlyInput}
            accessibilityLabel="Email address (read-only)"
          />

          <Input
            label="COMPANY"
            value={profile.company}
            onChangeText={(v) => updateField('company', v)}
            autoCapitalize="words"
            accessibilityLabel="Company name"
          />

          <Input
            label="TITLE"
            value={profile.title}
            onChangeText={(v) => updateField('title', v)}
            autoCapitalize="words"
            accessibilityLabel="Job title"
          />
        </View>

        <View style={styles.accountSection}>
          <Divider />
          <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
            ACCOUNT
          </Text>

          <View style={styles.accountButtons}>
            <Button
              mode="ghost"
              label="CHANGE PASSWORD"
              onPress={handleChangePassword}
              fullWidth
            />
            <View style={styles.buttonGap} />
            <Button
              mode="destructive"
              label="DELETE ACCOUNT"
              onPress={handleDeleteAccount}
              fullWidth
            />
          </View>
        </View>

        <Divider />

        <ListItem
          title="PRIVACY POLICY"
          onPress={() => Linking.openURL(PRIVACY_URL)}
        />
        <ListItem
          title="TERMS OF SERVICE"
          onPress={() => Linking.openURL(TERMS_URL)}
        />

        <Divider />

        <View style={styles.saveWrapper}>
          <Button
            mode="primary"
            label="SAVE CHANGES"
            onPress={handleSave}
            disabled={isSaving}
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
  fields: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  readonlyInput: {
    color: colors.fgSecondary,
    opacity: 0.6,
  },
  accountSection: {
    marginTop: spacing.xl,
  },
  sectionLabel: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  accountButtons: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  buttonGap: {
    height: spacing.sm,
  },
  saveWrapper: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  routeStateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  routeStateTitle: {
    marginBottom: spacing.sm,
  },
  routeStateBody: {
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
  },
});
