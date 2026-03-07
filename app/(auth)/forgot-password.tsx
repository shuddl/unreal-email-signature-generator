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

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function handleReset() {
    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email);
    if (authError) {
      setError(authError.message);
    } else {
      setSent(true);
    }
    setLoading(false);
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
                CHECK YOUR INBOX. WE'VE SENT A RESET LINK.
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
                {loading ? (
                  <ActivityIndicator color={colors.fg} style={styles.loader} />
                ) : (
                  <Button label="SEND RESET LINK" mode="primary" onPress={handleReset} />
                )}
                <View style={styles.dividerRow}>
                  <Divider />
                </View>
              </>
            )}

            <Button
              label="BACK TO SIGN IN"
              mode="ghost"
              onPress={() => router.replace('/(auth)/login')}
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
