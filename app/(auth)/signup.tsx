import { useEffect, useState } from 'react';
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
import { Text, Button, Input, Divider, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { normalizeAuthError, validateSignupInput } from '../../lib/auth/validation';
import { classifyAuthError, emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

export default function SignupScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    emitOnboardingEvent({ name: 'auth_signup_view' });
  }, []);

  async function handleCreateAccount() {
    if (loading) return;

    setError('');
    const validationError = validateSignupInput({ fullName, email, password, confirmPassword });
    if (validationError) {
      setError(validationError);
      emitOnboardingEvent({
        name: 'auth_signup_failure',
        method: 'password',
        errorCode: 'validation',
      });
      return;
    }

    setLoading(true);
    emitOnboardingEvent({ name: 'auth_signup_submit', method: 'password' });
    try {
      const { error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (authError) {
        setError(normalizeAuthError(authError.message));
        emitOnboardingEvent({
          name: 'auth_signup_failure',
          method: 'password',
          errorCode: classifyAuthError(authError.message),
        });
      } else {
        setSuccess(true);
        emitOnboardingEvent({ name: 'auth_signup_success', method: 'password' });
      }
    } catch (e) {
      setError(normalizeAuthError((e as Error).message));
      emitOnboardingEvent({
        name: 'auth_signup_failure',
        method: 'password',
        errorCode: 'unknown',
      });
    } finally {
      setLoading(false);
    }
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
          <View style={styles.successBannerWrap}>
            <StatusBanner
              variant="success"
              eyebrow="Next step"
              title="Confirm your email"
              body={`We sent a confirmation link to ${email}. Open it, then come back to sign in.`}
            />
          </View>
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
              <View style={styles.statusWrap}>
                <StatusBanner
                  variant="error"
                  eyebrow="Signup issue"
                  title={error}
                  body="Update the form and try again. We only ask for the fields needed to create your account."
                />
              </View>
            ) : null}
          </View>

          {/* BOTTOM SECTION */}
          <View style={styles.bottom}>
            <Button
              label={loading ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT'}
              mode="primary"
              onPress={handleCreateAccount}
              disabled={loading}
            />
            {loading ? <ActivityIndicator color={colors.fg} style={styles.loader} /> : null}

            <View style={styles.dividerRow}>
              <Divider />
            </View>

            <Button
              label="ALREADY HAVE AN ACCOUNT"
              mode="ghost"
              onPress={() => router.push('/(auth)/login')}
              disabled={loading}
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
  successBannerWrap: {
    marginTop: spacing.xl,
  },
  middle: {
    marginVertical: spacing.xl,
  },
  statusWrap: {
    marginTop: spacing.sm,
  },
  fieldGap: {
    height: spacing.md,
  },
  bottom: {},
  dividerRow: {
    marginVertical: spacing.md,
  },
  loader: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
});
