import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useInstallStore } from '../../../lib/stores/install';
import { Button, Card, Divider, ScreenHeader, StatusBanner, Text } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';

interface InstallGuide {
  id: string;
  title: string;
  steps: string[];
}

const INSTALL_GUIDES: InstallGuide[] = [
  {
    id: 'gmail',
    title: 'Gmail',
    steps: [
      'Open Gmail Settings and select "See all settings".',
      'Scroll to the Signature section.',
      'Create or edit a signature entry.',
      'Paste your copied Email Siggy HTML.',
    ],
  },
  {
    id: 'outlook',
    title: 'Outlook',
    steps: [
      'Open Outlook Settings and select "View all Outlook settings".',
      'Go to Mail, then Compose and reply.',
      'Paste your copied Email Siggy HTML into Email signature.',
    ],
  },
  {
    id: 'apple-mail',
    title: 'Apple Mail',
    steps: [
      'Open Mail, then Settings, then Signatures.',
      'Create a new signature.',
      'Paste your copied Email Siggy HTML in the signature body.',
    ],
  },
];

export default function InstallGuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const isCopying = useInstallStore((s) => s.isCopying);
  const isSendingTest = useInstallStore((s) => s.isSendingTest);
  const copyError = useInstallStore((s) => s.copyError);
  const testEmailError = useInstallStore((s) => s.testEmailError);
  const copySignatureHTML = useInstallStore((s) => s.copySignatureHTML);
  const sendTestEmail = useInstallStore((s) => s.sendTestEmail);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleCopy = useCallback(async () => {
    if (!id) return;
    await copySignatureHTML(id);
    if (!useInstallStore.getState().copyError) {
      setNotice('SIGNATURE HTML COPIED.');
    }
  }, [id, copySignatureHTML]);

  const handleSendTest = useCallback(async () => {
    if (!id) return;
    await sendTestEmail(id);
    if (!useInstallStore.getState().testEmailError) {
      setNotice('TEST EMAIL SENT.');
    }
  }, [id, sendTestEmail]);

  if (!id) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="INSTALL" showBack fallbackHref="/signatures" />
        <View style={styles.stateWrap}>
          <StatusBanner
            variant="error"
            eyebrow="Route issue"
            title="Install route is incomplete"
            body="We could not match this install link to a signature. Go back to your signature list and reopen the install guide from there."
            actionLabel="Back to signatures"
            onAction={() => router.replace('/signatures')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const anyOperationInFlight = isCopying || isSendingTest;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="INSTALL" showBack fallbackHref="/signatures" />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <StatusBanner
          variant="info"
          eyebrow="Install checklist"
          title="Install this signature without guessing"
          body="Copy the HTML, open the email client guide you need, then send yourself a test before installing it broadly."
        />

        <View style={styles.actions}>
          <Button
            label={isCopying ? 'Copying HTML...' : 'Copy HTML first'}
            mode="primary"
            fullWidth
            onPress={handleCopy}
            disabled={anyOperationInFlight}
          />
          <Button
            label={isSendingTest ? 'Sending test...' : 'Send test email'}
            mode="ghost"
            fullWidth
            onPress={handleSendTest}
            disabled={anyOperationInFlight}
          />
          {anyOperationInFlight ? (
            <View style={styles.progressRow}>
              <ActivityIndicator size="small" color={colors.coral} />
              <Text variant="caption" color={colors.fgSecondary}>
                PROCESSING...
              </Text>
            </View>
          ) : null}
        </View>

        {copyError ? (
          <StatusBanner
            variant="error"
            eyebrow="Copy issue"
            title="HTML copy failed"
            body={copyError}
          />
        ) : testEmailError ? (
          <StatusBanner
            variant="error"
            eyebrow="Test issue"
            title="Test email failed"
            body={testEmailError}
          />
        ) : notice ? (
          <StatusBanner
            variant="success"
            eyebrow="Ready"
            title={
              notice === 'SIGNATURE HTML COPIED.' ? 'Signature HTML copied' : 'Test email sent'
            }
            body={
              notice === 'SIGNATURE HTML COPIED.'
                ? 'Paste it into your email client, then expand the instructions below for a client-specific walkthrough.'
                : 'Check your inbox and confirm the signature renders the way you expect before installing it broadly.'
            }
          />
        ) : null}

        <Divider />

        <Text variant="title">CHOOSE YOUR EMAIL CLIENT</Text>
        <View style={styles.guides}>
          {INSTALL_GUIDES.map((guide) => {
            const isExpanded = expandedId === guide.id;
            return (
              <Card key={guide.id} padding={spacing.md} style={styles.guideCard}>
                <Pressable
                  style={styles.guideHeader}
                  onPress={() => setExpandedId(isExpanded ? null : guide.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${guide.title} instructions`}
                >
                  <Text variant="title">{guide.title.toUpperCase()}</Text>
                  <Text variant="caption" color={colors.fgSecondary}>
                    {isExpanded ? 'HIDE' : 'SHOW'}
                  </Text>
                </Pressable>

                {isExpanded ? (
                  <View style={styles.steps}>
                    {guide.steps.map((step, index) => (
                      <View key={`${guide.id}-${index}`} style={styles.stepRow}>
                        <Text variant="caption" color={colors.fgSecondary}>
                          {index + 1}.
                        </Text>
                        <Text variant="body" color={colors.fgSecondary} style={styles.stepText}>
                          {step}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            );
          })}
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
  stateWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  guides: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  guideCard: {
    width: '100%',
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  steps: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stepText: {
    flex: 1,
  },
});
