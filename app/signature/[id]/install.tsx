import { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Appbar, Button, List, Text, Divider, Snackbar, useTheme } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useInstallStore } from '../../../lib/stores/install';
import { spacing, borderRadius } from '../../../lib/constants/theme';

export default function InstallGuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  const isCopying = useInstallStore((s) => s.isCopying);
  const isSendingTest = useInstallStore((s) => s.isSendingTest);
  const copyError = useInstallStore((s) => s.copyError);
  const testEmailError = useInstallStore((s) => s.testEmailError);
  const copySignatureHTML = useInstallStore((s) => s.copySignatureHTML);
  const sendTestEmail = useInstallStore((s) => s.sendTestEmail);

  const [snackMessage, setSnackMessage] = useState('');

  const handleCopy = async () => {
    if (!id) return;
    await copySignatureHTML(id);
    if (!useInstallStore.getState().copyError) {
      setSnackMessage('Signature HTML copied to clipboard!');
    }
  };

  const handleSendTest = async () => {
    if (!id) return;
    await sendTestEmail(id);
    if (!useInstallStore.getState().testEmailError) {
      setSnackMessage('Test email sent!');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Install Signature" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Button
          mode="contained"
          onPress={handleCopy}
          loading={isCopying}
          disabled={isCopying}
          icon="content-copy"
          style={styles.mainButton}
        >
          Copy Signature HTML
        </Button>

        {copyError && (
          <Text style={[styles.errorText, { color: theme.colors.error }]}>{copyError}</Text>
        )}

        <Button
          mode="outlined"
          onPress={handleSendTest}
          loading={isSendingTest}
          disabled={isSendingTest}
          icon="email-outline"
          style={styles.secondaryButton}
        >
          Send Test Email
        </Button>

        {testEmailError && (
          <Text style={[styles.errorText, { color: theme.colors.error }]}>{testEmailError}</Text>
        )}

        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Installation Instructions
        </Text>

        <List.Accordion title="Gmail" id="gmail">
          <List.Item title="Step 1" description="Open Gmail Settings > See all settings" />
          <List.Item title="Step 2" description="Scroll to 'Signature' section" />
          <List.Item title="Step 3" description="Create new signature or edit existing" />
          <List.Item title="Step 4" description="Paste the copied HTML into the signature editor" />
        </List.Accordion>

        <List.Accordion title="Outlook" id="outlook">
          <List.Item title="Step 1" description="Go to Settings > View all Outlook settings" />
          <List.Item title="Step 2" description="Select Mail > Compose and reply" />
          <List.Item title="Step 3" description="Under 'Email signature', paste the copied HTML" />
        </List.Accordion>

        <List.Accordion title="Apple Mail" id="apple-mail">
          <List.Item title="Step 1" description="Open Mail > Settings > Signatures" />
          <List.Item title="Step 2" description="Create a new signature" />
          <List.Item title="Step 3" description="Paste the copied HTML into the signature body" />
        </List.Accordion>
      </ScrollView>

      <Snackbar
        visible={!!snackMessage}
        onDismiss={() => setSnackMessage('')}
        duration={3000}
      >
        {snackMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 40,
  },
  mainButton: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
  },
  secondaryButton: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
  },
  errorText: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  divider: {
    marginVertical: spacing.lg,
  },
  sectionTitle: {
    marginBottom: spacing.md,
  },
});
