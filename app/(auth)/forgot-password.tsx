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
import { Text, Button, Input, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { isValidEmail, normalizeAuthError } from '../../lib/auth/validation';
import { classifyAuthError, emitOnboardingEvent } from '../../lib/analytics/onboarding-events';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    emitOnboardingEvent({ name: 'auth_forgot_password_view' });
  }, []);

  async function handleReset() {
    if (loading || sent) return;

    const normalizedEmail = email.trim();
    if (!isValidEmail(normalizedEmail)) {
      setError('Enter a valid email address.');
      emitOnboardingEvent({
        name: 'auth_forgot_password_failure',
        method: 'password',
        errorCode: 'validation',
      });
      return;
    }

    setLoading(true);
    setError('');
    emitOnboardingEvent({ name: 'auth_forgot_password_submit', method: 'password' });
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (authError) {
        setError(normalizeAuthError(authError.message));
        emitOnboardingEvent({
          name: 'auth_forgot_password_failure',
          method: 'password',
          errorCode: classifyAuthError(authError.message),
        });
      } else {
        setSent(true);
        emitOnboardingEvent({ name: 'auth_forgot_password_success', method: 'password' });
      }
    } catch (e) {
      setError(normalizeAuthError((e as Error).message));
      emitOnboardingEvent({ name: 'auth_forgot_password_failure', method: 'password', errorCode: 'unknown' });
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
                fontSize: 56,
                letterSpacing: -2,
                color: colors.fg,
                lineHeight: 60,
              }}
            >
              RESET.
            </Text>
            <Text variant="caption" color={colors.fgSecondary} style={styles.tagline}>
              ENTER YOUR EMAIL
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
              editable={!sent}
            />

            {sent ? (
              <Text variant="body" style={styles.sentMessage}>
                CHECK YOUR INBOX. WE&apos;VE SENT A RESET LINK.
              </Text>
            ) : null}

            {error ? (
              <Text variant="caption" style={styles.errorText}>
                {error}
              </Text>
            ) : null}
          </View>

          {/* BOTTOM SECTION */}
          <View style={styles.bottom}>
            {!sent && (
              <>
                <Button
                  label={loading ? 'SENDING LINK...' : 'SEND RESET LINK'}
                  mode="primary"
                  onPress={handleReset}
                  disabled={loading}
                />
                {loading ? <ActivityIndicator color={colors.fg} style={styles.loader} /> : null}
                <View style={styles.dividerRow}>
                  <Divider />
                </View>
              </>
            )}

            <Button
              label="BACK TO SIGN IN"
              mode="ghost"
              onPress={() => router.replace('/(auth)/login')}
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
  sentMessage: {
    color: colors.coral,
    marginTop: spacing.lg,
  },
  errorText: {
    color: colors.coral,
    marginTop: spacing.sm,
  },
  bottom: {},
  loader: {
    marginBottom: spacing.md,
  },
  dividerRow: {
    marginVertical: spacing.md,
  },
});
