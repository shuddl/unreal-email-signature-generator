import { useState } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useInstallStore } from '../../../lib/stores/install';
import { spacing, borderRadius } from '../../../lib/constants/theme';

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  error: '#FF4D6A',
  primary: '#7C3AED',
  primaryLight: '#1E0A3C',
  white: '#FFFFFF',
  divider: '#2A2A4A',
} as const;

interface AccordionItem {
  id: string;
  title: string;
  steps: string[];
}

const INSTALL_GUIDES: AccordionItem[] = [
  {
    id: 'gmail',
    title: 'Gmail',
    steps: [
      'Open Gmail Settings > See all settings',
      "Scroll to 'Signature' section",
      'Create new signature or edit existing',
      'Paste the copied HTML into the signature editor',
    ],
  },
  {
    id: 'outlook',
    title: 'Outlook',
    steps: [
      'Go to Settings > View all Outlook settings',
      'Select Mail > Compose and reply',
      "Under 'Email signature', paste the copied HTML",
    ],
  },
  {
    id: 'apple-mail',
    title: 'Apple Mail',
    steps: [
      'Open Mail > Settings > Signatures',
      'Create a new signature',
      'Paste the copied HTML into the signature body',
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

  const [snackMessage, setSnackMessage] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Go back">
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Install Signature</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Copy button */}
        <TouchableOpacity
          style={[styles.mainButton, isCopying && styles.buttonDisabled]}
          onPress={handleCopy}
          disabled={isCopying}
          accessibilityLabel="Copy Signature HTML"
        >
          {isCopying ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.mainButtonText}>Copy Signature HTML</Text>
          )}
        </TouchableOpacity>

        {copyError ? (
          <Text style={styles.errorText}>{copyError}</Text>
        ) : null}

        {/* Send test button */}
        <TouchableOpacity
          style={[styles.secondaryButton, isSendingTest && styles.buttonDisabled]}
          onPress={handleSendTest}
          disabled={isSendingTest}
          accessibilityLabel="Send Test Email"
        >
          {isSendingTest ? (
            <ActivityIndicator color={C.primary} size="small" />
          ) : (
            <Text style={styles.secondaryButtonText}>Send Test Email</Text>
          )}
        </TouchableOpacity>

        {testEmailError ? (
          <Text style={styles.errorText}>{testEmailError}</Text>
        ) : null}

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Installation Instructions</Text>

        {INSTALL_GUIDES.map((guide) => {
          const isOpen = expandedId === guide.id;
          return (
            <View key={guide.id} style={styles.accordion}>
              <TouchableOpacity
                style={styles.accordionHeader}
                onPress={() => setExpandedId(isOpen ? null : guide.id)}
                accessibilityRole="button"
                accessibilityLabel={`${guide.title} instructions`}
                accessibilityState={{ expanded: isOpen }}
              >
                <Text style={styles.accordionTitle}>{guide.title}</Text>
                <Text style={styles.accordionChevron}>{isOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>
              {isOpen && (
                <View style={styles.accordionContent}>
                  {guide.steps.map((step, i) => (
                    <View key={i} style={styles.stepRow}>
                      <View style={styles.stepNumber}>
                        <Text style={styles.stepNumberText}>{i + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Snackbar */}
      {snackMessage ? (
        <View style={styles.snackbar}>
          <Text style={styles.snackbarText}>{snackMessage}</Text>
          <TouchableOpacity onPress={() => setSnackMessage('')}>
            <Text style={styles.snackbarDismiss}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { width: 60 },
  backText: { color: C.primary, fontSize: 15 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  content: { padding: spacing.md, paddingBottom: 40 },
  mainButton: {
    backgroundColor: C.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  mainButtonText: { color: C.white, fontSize: 15, fontWeight: '700' },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.primary,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  secondaryButtonText: { color: C.primary, fontSize: 15, fontWeight: '600' },
  buttonDisabled: { opacity: 0.5 },
  errorText: {
    color: C.error,
    textAlign: 'center',
    marginBottom: spacing.sm,
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: C.divider,
    marginVertical: spacing.lg,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.text,
    marginBottom: spacing.md,
  },
  accordion: {
    backgroundColor: C.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  accordionTitle: { fontSize: 15, fontWeight: '600', color: C.text },
  accordionChevron: { fontSize: 11, color: C.textMuted },
  accordionContent: { padding: spacing.md, paddingTop: 0, gap: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.primaryLight,
    borderWidth: 1,
    borderColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepNumberText: { fontSize: 11, fontWeight: '700', color: C.primary },
  stepText: { fontSize: 13, color: C.textMuted, flex: 1, lineHeight: 20 },
  snackbar: {
    position: 'absolute',
    bottom: spacing.lg,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: C.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    elevation: 4,
  },
  snackbarText: { color: C.text, fontSize: 14, flex: 1 },
  snackbarDismiss: { color: C.primary, fontSize: 16, marginLeft: spacing.sm },
});
