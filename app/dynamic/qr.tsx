import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import {
  QR_TYPES,
  QR_ERROR_CORRECTIONS,
  type QrType,
  type QrErrorCorrection,
} from '../../lib/types/dynamic-block';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

const PLACEHOLDER_MAP: Record<QrType, string> = {
  url: 'Enter URL',
  vcard: 'Enter vCard data',
  text: 'Enter text',
};

export default function QrScreen() {
  const router = useRouter();
  const { createBlock, isLoading } = useDynamicBlockStore();

  const [qrType, setQrType] = useState<QrType>('url');
  const [data, setData] = useState('');
  const [errorCorrection, setErrorCorrection] = useState<QrErrorCorrection>('M');
  const [size, setSize] = useState('200');
  const [foregroundColor, setForegroundColor] = useState('#000000');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    if (!data.trim()) return;
    setError(null);

    try {
      const id = await createBlock('qr_code', {
        data: data.trim(),
        qrType,
        size: parseInt(size, 10) || 200,
        foregroundColor,
        backgroundColor,
        errorCorrection,
      });

      if (id) {
        router.replace(`/dynamic/${id}`);
      }
    } catch (err: any) {
      setError(err.message ?? 'Generation failed');
    }
  }, [data, qrType, size, foregroundColor, backgroundColor, errorCorrection, createBlock, router]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create QR Code" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          QR Type
        </Text>
        <View style={styles.chipRow}>
          {QR_TYPES.map((type) => (
            <Chip
              key={type.value}
              selected={qrType === type.value}
              onPress={() => setQrType(type.value)}
              style={styles.chip}
            >
              {type.label}
            </Chip>
          ))}
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Data
        </Text>
        <TextInput
          mode="outlined"
          placeholder={PLACEHOLDER_MAP[qrType]}
          value={data}
          onChangeText={setData}
          multiline
          numberOfLines={3}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Error Correction
        </Text>
        <View style={styles.chipRow}>
          {QR_ERROR_CORRECTIONS.map((ec) => (
            <Chip
              key={ec.value}
              selected={errorCorrection === ec.value}
              onPress={() => setErrorCorrection(ec.value)}
              style={styles.chip}
            >
              {ec.label}
            </Chip>
          ))}
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Size (px)
        </Text>
        <TextInput
          mode="outlined"
          placeholder="200"
          value={size}
          onChangeText={setSize}
          keyboardType="numeric"
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Foreground Color
        </Text>
        <TextInput
          mode="outlined"
          placeholder="#000000"
          value={foregroundColor}
          onChangeText={setForegroundColor}
          autoCapitalize="none"
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Background Color
        </Text>
        <TextInput
          mode="outlined"
          placeholder="#FFFFFF"
          value={backgroundColor}
          onChangeText={setBackgroundColor}
          autoCapitalize="none"
          style={styles.input}
        />

        <Button
          mode="contained"
          onPress={handleGenerate}
          disabled={!data.trim() || isLoading}
          style={styles.generateBtn}
          contentStyle={styles.generateBtnContent}
        >
          {isLoading ? 'Generating...' : 'Generate QR Code'}
        </Button>

        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Text variant="bodySmall" style={styles.loadingText}>
              Generating QR code...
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  generateBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  generateBtnContent: { paddingVertical: spacing.xs },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  loadingText: { color: appTheme.colors.textSecondary },
});
