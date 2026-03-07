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
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../../lib/supabase';
import { Text, Button, Input, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSignIn() {
    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError(authError.message);
    }
    setLoading(false);
  }

  async function handleAppleSignIn() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        setLoading(true);
        const { error: authError } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
        });
        if (authError) setError(authError.message);
        setLoading(false);
      }
    } catch (e: any) {
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        setError('Apple Sign-In failed');
      }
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
              <Text
                variant="caption"
                style={{ color: colors.coral, marginTop: spacing.sm }}
              >
                {error}
              </Text>
            ) : null}
          </View>

          {/* BOTTOM SECTION */}
          <View style={styles.bottom}>
            {loading ? (
              <ActivityIndicator color={colors.fg} style={{ marginBottom: spacing.md }} />
            ) : (
              <Button label="SIGN IN" mode="primary" onPress={handleSignIn} />
            )}

            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={0}
              style={styles.appleButton}
              onPress={handleAppleSignIn}
            />

            <View style={styles.dividerRow}>
              <Divider />
            </View>

            <Button
              label="CREATE ACCOUNT"
              mode="ghost"
              onPress={() => router.push('/(auth)/signup')}
            />
            <View style={styles.fieldGap} />
            <Button
              label="FORGOT PASSWORD"
              mode="ghost"
              onPress={() => router.push('/(auth)/forgot-password')}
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
  fieldGap: {
    height: spacing.md,
  },
  bottom: {
    gap: 0,
  },
  dividerRow: {
    marginVertical: spacing.md,
  },
  appleButton: {
    height: 48,
    marginTop: spacing.sm,
  },
});
