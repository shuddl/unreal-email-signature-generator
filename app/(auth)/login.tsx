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
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../../lib/supabase';
import { Text, Button, Input, Divider, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { isValidEmail, normalizeAuthError } from '../../lib/auth/validation';
import { classifyAuthError, emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    emitOnboardingEvent({ name: 'auth_login_view' });
  }, []);

  async function handleSignIn() {
    if (loading) return;

    const normalizedEmail = email.trim();
    if (!isValidEmail(normalizedEmail)) {
      setError('Enter a valid email address.');
      emitOnboardingEvent({
        name: 'auth_login_failure',
        method: 'password',
        errorCode: 'validation',
      });
      return;
    }

    if (!password.trim()) {
      setError('Enter your password.');
      emitOnboardingEvent({
        name: 'auth_login_failure',
        method: 'password',
        errorCode: 'validation',
      });
      return;
    }

    setLoading(true);
    setError('');
    emitOnboardingEvent({ name: 'auth_login_submit', method: 'password' });
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (authError) {
        setError(normalizeAuthError(authError.message));
        emitOnboardingEvent({
          name: 'auth_login_failure',
          method: 'password',
          errorCode: classifyAuthError(authError.message),
        });
      } else {
        emitOnboardingEvent({ name: 'auth_login_success', method: 'password' });
      }
    } catch (e) {
      setError(normalizeAuthError((e as Error).message));
      emitOnboardingEvent({ name: 'auth_login_failure', method: 'password', errorCode: 'unknown' });
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleSignIn() {
    if (loading) return;

    setError('');
    setLoading(true);
    emitOnboardingEvent({ name: 'auth_login_submit', method: 'apple' });

    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        const { error: authError } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
        });
        if (authError) {
          setError(normalizeAuthError(authError.message));
          emitOnboardingEvent({
            name: 'auth_login_failure',
            method: 'apple',
            errorCode: classifyAuthError(authError.message),
          });
        } else {
          emitOnboardingEvent({ name: 'auth_login_success', method: 'apple' });
        }
      } else {
        setError('Unable to sign in with Apple. Please try again.');
        emitOnboardingEvent({ name: 'auth_login_failure', method: 'apple', errorCode: 'unknown' });
      }
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      if (code !== 'ERR_REQUEST_CANCELED') {
        setError('Unable to sign in with Apple. Please try again.');
        emitOnboardingEvent({ name: 'auth_login_failure', method: 'apple', errorCode: 'unknown' });
      }
    } finally {
      setLoading(false);
    }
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
            <Text variant="caption" color={colors.fgSecondary} style={styles.tagline}>
              EMAIL SIGNATURES THAT PERFORM
            </Text>
          </View>

          {/* MIDDLE SECTION — form */}
          <View style={styles.middle}>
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
              autoComplete="password"
            />
            {error ? (
              <View style={styles.statusWrap}>
                <StatusBanner
                  variant="error"
                  eyebrow="Login issue"
                  title={error}
                  body="Double-check your details or use Apple sign-in if this account was created there."
                />
              </View>
            ) : null}
          </View>

          {/* BOTTOM SECTION */}
          <View style={styles.bottom}>
            <Button
              label={loading ? 'SIGNING IN...' : 'SIGN IN'}
              mode="primary"
              onPress={handleSignIn}
              disabled={loading}
            />
            {loading ? <ActivityIndicator color={colors.fg} style={styles.loader} /> : null}

            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={0}
              style={styles.appleButton}
              onPress={handleAppleSignIn}
              accessibilityLabel="Sign in with Apple"
              accessibilityHint="Continue using your Apple account."
            />

            <View style={styles.dividerRow}>
              <Divider />
            </View>

            <Button
              label="CREATE ACCOUNT"
              mode="ghost"
              onPress={() => router.push('/(auth)/signup')}
              disabled={loading}
            />
            <View style={styles.fieldGap} />
            <Button
              label="FORGOT PASSWORD"
              mode="ghost"
              onPress={() => router.push('/(auth)/forgot-password')}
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
  top: {
    paddingTop: spacing.xl,
  },
  tagline: {
    marginTop: spacing.xs,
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
  bottom: {
    gap: 0,
  },
  dividerRow: {
    marginVertical: spacing.md,
  },
  loader: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  appleButton: {
    height: 48,
    marginTop: spacing.sm,
  },
});
