import { useState } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Text, Button, Input, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

export default function SignupScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleCreateAccount() {
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (authError) {
      setError(authError.message);
    } else {
      setSuccess(true);
    }
    setLoading(false);
  }

  if (success) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.successContainer}>
          <Text
            style={{
              fontFamily: 'Syne_800ExtraBold',
              fontSize: 72,
              letterSpacing: -3,
              color: colors.fg,
              lineHeight: 72,
            }}
          >
            DONE.
          </Text>
          <Text variant="caption" color={colors.fgSecondary} style={{ marginTop: spacing.xs }}>
            CHECK YOUR INBOX TO CONFIRM
          </Text>
          <Text variant="body" style={{ marginTop: spacing.xl, color: colors.fgSecondary }}>
            We sent a confirmation link to {email}
          </Text>
          <View style={{ marginTop: spacing.xl }}>
            <Button
              label="BACK TO SIGN IN"
              mode="primary"
              onPress={() => router.replace('/(auth)/login')}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.kav}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* TOP SECTION */}
          <View style={styles.top}>
            <Text
              style={{
                fontFamily: 'Syne_800ExtraBold',
                fontSize: 72,
                letterSpacing: -3,
                color: colors.fg,
                lineHeight: 72,
              }}
            >
              SIGGY.
            </Text>
            <Text variant="caption" color={colors.fgSecondary} style={{ marginTop: spacing.xs }}>
              CREATE YOUR ACCOUNT
            </Text>
          </View>

          {/* MIDDLE SECTION — form */}
          <View style={styles.middle}>
            <Input
              label="FULL NAME"
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
            />
            <View style={styles.fieldGap} />
            <Input
              label="EMAIL"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <View style={styles.fieldGap} />
            <Input
              label="PASSWORD"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
            />
            <View style={styles.fieldGap} />
            <Input
              label="CONFIRM PASSWORD"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
            />
            {error ? (
              <Text variant="caption" style={{ color: colors.coral, marginTop: spacing.sm }}>
                {error}
              </Text>
            ) : null}
          </View>

          {/* BOTTOM SECTION */}
          <View style={styles.bottom}>
            {loading ? (
              <ActivityIndicator color={colors.fg} style={{ marginBottom: spacing.md }} />
            ) : (
              <Button label="CREATE ACCOUNT" mode="primary" onPress={handleCreateAccount} />
            )}

            <View style={styles.dividerRow}>
              <Divider />
            </View>

            <Button
              label="ALREADY HAVE AN ACCOUNT"
              mode="ghost"
              onPress={() => router.push('/(auth)/login')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  kav: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  successContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  top: {
    paddingTop: spacing.xl,
  },
  middle: {
    marginVertical: spacing.xl,
  },
  fieldGap: {
    height: spacing.md,
  },
  bottom: {},
  dividerRow: {
    marginVertical: spacing.md,
  },
});
