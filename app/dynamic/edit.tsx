import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, TextInput, Text, Pressable } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { QR_TYPES, QR_ERROR_CORRECTIONS, DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { QrType, QrErrorCorrection } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  textPlaceholder: '#555577',
  error: '#FF4D6A',
  primary: '#7C3AED',
  primaryLight: '#1E0A3C',
  white: '#FFFFFF',
} as const;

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
        <Text style={styles.headlineSmall}>Not Found</Text>
      </View>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Go back">
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit {typeLabel}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {block.blockType === 'qr_code' ? (
          <>
            <Text style={styles.sectionTitle}>QR Type</Text>
            <View style={styles.chipRow}>
              {QR_TYPES.map((type) => (
                <Pressable
                  key={type.value}
                  onPress={() => setQrType(type.value)}
                  style={[styles.chip, qrType === type.value && styles.chipSelected]}
                  accessibilityLabel={type.label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: qrType === type.value }}
                >
                  <Text style={[styles.chipText, qrType === type.value && styles.chipTextSelected]}>
                    {type.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Data</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter data"
              placeholderTextColor={C.textPlaceholder}
              value={data}
              onChangeText={setData}
              multiline
              numberOfLines={3}
            />

            <Text style={styles.sectionTitle}>Error Correction</Text>
            <View style={styles.chipRow}>
              {QR_ERROR_CORRECTIONS.map((ec) => (
                <Pressable
                  key={ec.value}
                  onPress={() => setErrorCorrection(ec.value)}
                  style={[styles.chip, errorCorrection === ec.value && styles.chipSelected]}
                  accessibilityLabel={ec.label}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: errorCorrection === ec.value }}
                >
                  <Text style={[styles.chipText, errorCorrection === ec.value && styles.chipTextSelected]}>
                    {ec.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionTitle}>Size (px)</Text>
            <TextInput
              style={styles.input}
              value={size}
              onChangeText={setSize}
              keyboardType="numeric"
              placeholderTextColor={C.textPlaceholder}
            />

            <Text style={styles.fieldLabel}>Foreground Color</Text>
            <TextInput
              style={styles.input}
              value={foregroundColor}
              onChangeText={setForegroundColor}
              autoCapitalize="none"
              placeholderTextColor={C.textPlaceholder}
            />
            <Text style={styles.fieldLabel}>Background Color</Text>
            <TextInput
              style={styles.input}
              value={qrBackgroundColor}
              onChangeText={setQrBackgroundColor}
              autoCapitalize="none"
              placeholderTextColor={C.textPlaceholder}
            />
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Target Date</Text>
            <TextInput
              style={styles.input}
              placeholder="2026-03-15T00:00:00Z"
              placeholderTextColor={C.textPlaceholder}
              value={targetDate}
              onChangeText={setTargetDate}
              autoCapitalize="none"
            />

            <Text style={styles.sectionTitle}>Label</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Product Launch"
              placeholderTextColor={C.textPlaceholder}
              value={label}
              onChangeText={setLabel}
            />

            <Text style={styles.sectionTitle}>Expired Text</Text>
            <TextInput
              style={styles.input}
              placeholder="LIVE NOW"
              placeholderTextColor={C.textPlaceholder}
              value={expiredText}
              onChangeText={setExpiredText}
            />

            <Text style={styles.sectionTitle}>Colors</Text>
            <Text style={styles.fieldLabel}>Background</Text>
            <TextInput
              style={styles.input}
              value={cdBackgroundColor}
              onChangeText={setCdBackgroundColor}
              autoCapitalize="none"
              placeholderTextColor={C.textPlaceholder}
            />
            <Text style={styles.fieldLabel}>Text</Text>
            <TextInput
              style={styles.input}
              value={textColor}
              onChangeText={setTextColor}
              autoCapitalize="none"
              placeholderTextColor={C.textPlaceholder}
            />
            <Text style={styles.fieldLabel}>Accent</Text>
            <TextInput
              style={styles.input}
              value={accentColor}
              onChangeText={setAccentColor}
              autoCapitalize="none"
              placeholderTextColor={C.textPlaceholder}
            />
          </>
        )}

        <Pressable
          style={({ pressed }) => [styles.saveBtn, (saving || isLoading) && styles.saveBtnDisabled, pressed && styles.saveBtnPressed]}
          onPress={handleSave}
          disabled={saving}
          accessibilityLabel="Save Changes"
        >
          {saving ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
          )}
        </Pressable>

        {error ? (
          <View style={styles.snackbar}>
            <Text style={styles.snackbarText}>{error}</Text>
            <TouchableOpacity onPress={() => setError(null)}>
              <Text style={styles.snackbarDismiss}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {success ? (
          <View style={[styles.snackbar, styles.snackbarSuccess]}>
            <Text style={styles.snackbarText}>Saved successfully</Text>
            <TouchableOpacity onPress={() => setSuccess(false)}>
              <Text style={styles.snackbarDismiss}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: C.bg,
  },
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
  headlineSmall: { fontSize: 20, fontWeight: '600', color: C.text },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    color: C.textMuted,
    marginBottom: 4,
    marginTop: spacing.xs,
  },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: C.text,
    fontSize: 15,
    marginBottom: spacing.sm,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  chipSelected: {
    backgroundColor: C.primaryLight,
    borderColor: C.primary,
  },
  chipText: { fontSize: 13, color: C.textMuted, fontWeight: '500' },
  chipTextSelected: { color: C.primary, fontWeight: '700' },
  saveBtn: {
    backgroundColor: C.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnPressed: { opacity: 0.85 },
  saveBtnText: { color: C.white, fontSize: 16, fontWeight: '700' },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#3D0020',
    borderRadius: borderRadius.sm,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  snackbarSuccess: { backgroundColor: '#0A2018' },
  snackbarText: { color: C.text, fontSize: 14, flex: 1 },
  snackbarDismiss: { color: C.primary, fontSize: 13, marginLeft: spacing.sm },
});
