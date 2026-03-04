import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, TextInput, Button, Appbar, ActivityIndicator, Snackbar } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function CountdownScreen() {
  const router = useRouter();
  const { createBlock, isLoading } = useDynamicBlockStore();

  const [targetDate, setTargetDate] = useState('');
  const [label, setLabel] = useState('');
  const [expiredText, setExpiredText] = useState('');
  const [backgroundColor, setBackgroundColor] = useState('#1E293B');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [accentColor, setAccentColor] = useState('#3B82F6');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = useCallback(async () => {
    if (!targetDate.trim()) return;
    setError(null);

    try {
      const id = await createBlock('countdown', {
        targetDate: targetDate.trim(),
        label: label.trim(),
        expiredText: expiredText.trim() || 'LIVE NOW',
        backgroundColor,
        textColor,
        accentColor,
        width: 600,
        height: 200,
      });

      if (id) {
        router.replace(`/dynamic/${id}`);
      }
    } catch (err: any) {
      setError(err.message ?? 'Creation failed');
    }
  }, [
    targetDate,
    label,
    expiredText,
    backgroundColor,
    textColor,
    accentColor,
    createBlock,
    router,
  ]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create Countdown" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Target Date
        </Text>
        <TextInput
          mode="outlined"
          placeholder="2026-03-15T00:00:00Z"
          value={targetDate}
          onChangeText={setTargetDate}
          autoCapitalize="none"
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Label
        </Text>
        <TextInput
          mode="outlined"
          placeholder="e.g., Product Launch"
          value={label}
          onChangeText={setLabel}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Expired Text
        </Text>
        <TextInput
          mode="outlined"
          placeholder="LIVE NOW"
          value={expiredText}
          onChangeText={setExpiredText}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Colors
        </Text>
        <TextInput
          mode="outlined"
          label="Background"
          placeholder="#1E293B"
          value={backgroundColor}
          onChangeText={setBackgroundColor}
          autoCapitalize="none"
          style={styles.input}
        />
        <TextInput
          mode="outlined"
          label="Text"
          placeholder="#FFFFFF"
          value={textColor}
          onChangeText={setTextColor}
          autoCapitalize="none"
          style={styles.input}
        />
        <TextInput
          mode="outlined"
          label="Accent"
          placeholder="#3B82F6"
          value={accentColor}
          onChangeText={setAccentColor}
          autoCapitalize="none"
          style={styles.input}
        />

        <Button
          mode="contained"
          onPress={handleCreate}
          disabled={!targetDate.trim() || isLoading}
          style={styles.createBtn}
          contentStyle={styles.createBtnContent}
        >
          {isLoading ? 'Creating...' : 'Create Countdown'}
        </Button>

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Text variant="bodySmall" style={styles.loadingText}>
              Creating countdown...
            </Text>
          </View>
        )}
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginBottom: spacing.sm },
  createBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  createBtnContent: { paddingVertical: spacing.xs },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  loadingText: { color: appTheme.colors.textSecondary },
});
