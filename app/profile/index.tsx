import { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Appbar,
  Avatar,
  Snackbar,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../lib/stores/auth';
import { spacing, borderRadius } from '../../lib/constants/theme';

interface ProfileData {
  full_name: string;
  email: string;
  company: string;
  title: string;
  phone: string;
  website: string;
  address: string;
  avatar_url: string;
}

const EMPTY_PROFILE: ProfileData = {
  full_name: '',
  email: '',
  company: '',
  title: '',
  phone: '',
  website: '',
  address: '',
  avatar_url: '',
};

export default function ProfileScreen() {
  const router = useRouter();
  const theme = useTheme();
  const user = useAuthStore((s) => s.user);

  const [profile, setProfile] = useState<ProfileData>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [snackbar, setSnackbar] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });

  const showSnackbar = useCallback((message: string) => {
    setSnackbar({ visible: true, message });
  }, []);

  // Load profile on mount
  useEffect(() => {
    if (!user?.id) return;

    async function loadProfile() {
      try {
        const { data, error } = await (supabase.from as any)('profiles')
          .select('full_name, email, company, title, phone, website, address, avatar_url')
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
            avatar_url: data.avatar_url ?? '',
          });
        } else {
          // No profile row yet — prefill email from auth
          setProfile((prev) => ({ ...prev, email: user!.email ?? '' }));
        }
      } catch {
        showSnackbar('Failed to load profile');
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
  }, [user, showSnackbar]);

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
      showSnackbar('Profile saved successfully');
    } catch {
      showSnackbar('Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  }, [user, profile, showSnackbar]);

  const updateField = useCallback((field: keyof ProfileData, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  }, []);

  // Derive initials for avatar fallback
  const initials = profile.full_name
    ? profile.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : (profile.email?.[0] ?? '?').toUpperCase();

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Go back" />
          <Appbar.Content title="Edit Profile" />
        </Appbar.Header>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} accessibilityLabel="Go back" />
        <Appbar.Content title="Edit Profile" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          {profile.avatar_url ? (
            <Avatar.Image size={120} source={{ uri: profile.avatar_url }} style={styles.avatar} />
          ) : (
            <Avatar.Text
              size={120}
              label={initials}
              style={[styles.avatar, { backgroundColor: theme.colors.primary }]}
            />
          )}
          <Text
            variant="bodySmall"
            style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.sm }}
          >
            Avatar can be updated from your signature editor
          </Text>
        </View>

        {/* Form Fields */}
        <TextInput
          label="Full Name"
          value={profile.full_name}
          onChangeText={(v) => updateField('full_name', v)}
          mode="outlined"
          style={styles.input}
          autoCapitalize="words"
          accessibilityLabel="Full name"
        />

        <TextInput
          label="Email"
          value={profile.email}
          mode="outlined"
          style={styles.input}
          disabled
          accessibilityLabel="Email address (read-only)"
        />

        <TextInput
          label="Company"
          value={profile.company}
          onChangeText={(v) => updateField('company', v)}
          mode="outlined"
          style={styles.input}
          autoCapitalize="words"
          accessibilityLabel="Company name"
        />

        <TextInput
          label="Title / Role"
          value={profile.title}
          onChangeText={(v) => updateField('title', v)}
          mode="outlined"
          style={styles.input}
          autoCapitalize="words"
          accessibilityLabel="Job title or role"
        />

        <TextInput
          label="Phone"
          value={profile.phone}
          onChangeText={(v) => updateField('phone', v)}
          mode="outlined"
          style={styles.input}
          keyboardType="phone-pad"
          accessibilityLabel="Phone number"
        />

        <TextInput
          label="Website"
          value={profile.website}
          onChangeText={(v) => updateField('website', v)}
          mode="outlined"
          style={styles.input}
          keyboardType="url"
          autoCapitalize="none"
          accessibilityLabel="Website URL"
        />

        <TextInput
          label="Address"
          value={profile.address}
          onChangeText={(v) => updateField('address', v)}
          mode="outlined"
          style={styles.input}
          multiline
          numberOfLines={3}
          accessibilityLabel="Mailing address"
        />

        {/* Save Button */}
        <Button
          mode="contained"
          onPress={handleSave}
          loading={isSaving}
          disabled={isSaving}
          style={styles.saveButton}
          contentStyle={styles.saveButtonContent}
          accessibilityLabel="Save profile changes"
        >
          Save Profile
        </Button>
      </ScrollView>

      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ visible: false, message: '' })}
        duration={3000}
      >
        {snackbar.message}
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
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  avatar: {
    marginBottom: spacing.xs,
  },
  input: {
    marginBottom: spacing.sm,
  },
  saveButton: {
    marginTop: spacing.md,
    borderRadius: borderRadius.sm,
  },
  saveButtonContent: {
    paddingVertical: spacing.xs,
  },
});
