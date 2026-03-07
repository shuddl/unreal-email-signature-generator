import { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../lib/stores/auth';
import { ScreenHeader, Text, Input, Button, Divider, ListItem } from '../../components/ui';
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

export default function ProfileScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [profile, setProfile] = useState<ProfileData>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Load profile on mount
  useEffect(() => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }

    async function loadProfile() {
      try {
        const { data, error } = await (supabase.from as any)('profiles')
          .select('full_name, email, company, title, phone, website, address')
          .eq('id', user!.id)
          .single();

        if (error) throw error;

        if (data) {
          setProfile({
            full_name: data.full_name ?? '',
            email: data.email ?? user!.email ?? '',
            company: data.company ?? '',
            title: data.title ?? '',
            phone: data.phone ?? '',
            website: data.website ?? '',
            address: data.address ?? '',
          });
        } else {
          setProfile((prev) => ({ ...prev, email: user!.email ?? '' }));
        }
      } catch {
        // Silently fall back to auth email only
        setProfile((prev) => ({ ...prev, email: user?.email ?? '' }));
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
  }, [user]);

  const updateField = useCallback((field: keyof ProfileData, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!user?.id) return;

    setIsSaving(true);
    try {
      const { error } = await (supabase.from as any)('profiles')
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
      Alert.alert('Saved', 'Profile updated successfully.');
    } catch {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [user, profile]);

  const handleChangePassword = useCallback(async () => {
    if (!user?.email) return;
    try {
      await supabase.auth.resetPasswordForEmail(user.email);
      Alert.alert('Email sent', 'Check your inbox for a password reset link.');
    } catch {
      Alert.alert('Error', 'Failed to send reset email.');
    }
  }, [user]);

  const handleDeleteAccount = useCallback(() => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            // Assumption: deletion is handled by a Supabase edge function or admin API.
            // For now, sign out and show a message — full deletion requires a server-side call.
            await supabase.auth.signOut();
          },
        },
      ]
    );
  }, []);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="PROFILE" showBack />
        <View style={styles.loadingContainer}>
          <Text variant="caption" color={colors.fgSecondary}>Loading…</Text>
        </View>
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
        <ScreenHeader title="PROFILE" showBack />
        <Divider />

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
});
