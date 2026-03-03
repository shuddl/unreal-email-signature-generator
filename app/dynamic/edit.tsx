import { useState, useCallback, useEffect } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { QR_TYPES, QR_ERROR_CORRECTIONS, DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { QrType, QrErrorCorrection } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function EditDynamicBlockScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, updateBlock, isLoading } = useDynamicBlockStore();
  const block = blocks.find((b) => b.id === id);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // QR fields
  const [qrType, setQrType] = useState<QrType>('url');
  const [data, setData] = useState('');
  const [errorCorrection, setErrorCorrection] = useState<QrErrorCorrection>('M');
  const [size, setSize] = useState('200');
  const [foregroundColor, setForegroundColor] = useState('#000000');
  const [qrBackgroundColor, setQrBackgroundColor] = useState('#FFFFFF');

  // Countdown fields
  const [targetDate, setTargetDate] = useState('');
  const [label, setLabel] = useState('');
  const [expiredText, setExpiredText] = useState('');
  const [cdBackgroundColor, setCdBackgroundColor] = useState('#1E293B');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [accentColor, setAccentColor] = useState('#3B82F6');

  // Hydrate form from block config
  useEffect(() => {
    if (!block) return;
    const config = block.config as Record<string, unknown>;
    if (block.blockType === 'qr_code') {
      setQrType((config.qrType as QrType) ?? 'url');
      setData(String(config.data ?? ''));
      setErrorCorrection((config.errorCorrection as QrErrorCorrection) ?? 'M');
      setSize(String(config.size ?? 200));
      setForegroundColor(String(config.foregroundColor ?? '#000000'));
      setQrBackgroundColor(String(config.backgroundColor ?? '#FFFFFF'));
    } else if (block.blockType === 'countdown') {
      setTargetDate(String(config.targetDate ?? ''));
      setLabel(String(config.label ?? ''));
      setExpiredText(String(config.expiredText ?? ''));
      setCdBackgroundColor(String(config.backgroundColor ?? '#1E293B'));
      setTextColor(String(config.textColor ?? '#FFFFFF'));
      setAccentColor(String(config.accentColor ?? '#3B82F6'));
    }
  }, [block]);

  const handleSave = useCallback(async () => {
    if (!block) return;
    setSaving(true);
    setError(null);

    try {
      let config: Record<string, unknown>;
      if (block.blockType === 'qr_code') {
        config = {
          data: data.trim(),
          qrType,
          size: parseInt(size, 10) || 200,
          foregroundColor,
          backgroundColor: qrBackgroundColor,
          errorCorrection,
        };
      } else {
        config = {
          targetDate: targetDate.trim(),
          label: label.trim(),
          expiredText: expiredText.trim() || 'LIVE NOW',
          backgroundColor: cdBackgroundColor,
          textColor,
          accentColor,
          width: 600,
          height: 200,
        };
      }

      await updateBlock(block.id, config);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message ?? 'Save failed');
    } finally {
      setSaving(false);
    }
  }, [
    block,
    data,
    qrType,
    size,
    foregroundColor,
    qrBackgroundColor,
    errorCorrection,
    targetDate,
    label,
    expiredText,
    cdBackgroundColor,
    textColor,
    accentColor,
    updateBlock,
  ]);

  if (!block) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall">Not Found</Text>
      </View>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title={`Edit ${typeLabel}`} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {block.blockType === 'qr_code' ? (
          <>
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
              placeholder="Enter data"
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
              value={size}
              onChangeText={setSize}
              keyboardType="numeric"
              style={styles.input}
            />

            <TextInput
              mode="outlined"
              label="Foreground Color"
              value={foregroundColor}
              onChangeText={setForegroundColor}
              autoCapitalize="none"
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Background Color"
              value={qrBackgroundColor}
              onChangeText={setQrBackgroundColor}
              autoCapitalize="none"
              style={styles.input}
            />
          </>
        ) : (
          <>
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
              value={cdBackgroundColor}
              onChangeText={setCdBackgroundColor}
              autoCapitalize="none"
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Text"
              value={textColor}
              onChangeText={setTextColor}
              autoCapitalize="none"
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Accent"
              value={accentColor}
              onChangeText={setAccentColor}
              autoCapitalize="none"
              style={styles.input}
            />
          </>
        )}

        <Button
          mode="contained"
          onPress={handleSave}
          disabled={saving}
          style={styles.saveBtn}
          contentStyle={styles.saveBtnContent}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>

        {saving && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
          </View>
        )}
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error ?? ''}
      </Snackbar>
      <Snackbar visible={success} onDismiss={() => setSuccess(false)} duration={2000}>
        Saved successfully
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  saveBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  saveBtnContent: { paddingVertical: spacing.xs },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
});
