import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import {
  QR_TYPES,
  QR_ERROR_CORRECTIONS,
  type QrType,
  type QrErrorCorrection,
} from '../../lib/types/dynamic-block';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { colors, spacing } from '../../lib/constants/design';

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
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="QR CODE" showBack={true} />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* QR Type selector */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          QR TYPE
        </Text>
        <View style={styles.chipRow}>
          {QR_TYPES.map((type) => (
            <Pressable
              key={type.value}
              onPress={() => setQrType(type.value)}
              style={[styles.chip, qrType === type.value && styles.chipSelected]}
              accessibilityRole="button"
            >
              <Text
                variant="caption"
                color={qrType === type.value ? colors.bg : colors.fg}
              >
                {type.label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Data"
          placeholder={PLACEHOLDER_MAP[qrType]}
          value={data}
          onChangeText={setData}
          multiline
          numberOfLines={3}
        />

        {/* Error correction selector */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          ERROR CORRECTION
        </Text>
        <View style={styles.chipRow}>
          {QR_ERROR_CORRECTIONS.map((ec) => (
            <Pressable
              key={ec.value}
              onPress={() => setErrorCorrection(ec.value)}
              style={[styles.chip, errorCorrection === ec.value && styles.chipSelected]}
              accessibilityRole="button"
            >
              <Text
                variant="caption"
                color={errorCorrection === ec.value ? colors.bg : colors.fg}
              >
                {ec.label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Size (px)"
          placeholder="200"
          value={size}
          onChangeText={setSize}
          keyboardType="numeric"
        />

        <Input
          label="Foreground Color"
          placeholder="#000000"
          value={foregroundColor}
          onChangeText={setForegroundColor}
          autoCapitalize="none"
        />

        <Input
          label="Background Color"
          placeholder="#FFFFFF"
          value={backgroundColor}
          onChangeText={setBackgroundColor}
          autoCapitalize="none"
        />

        {error && (
          <Text variant="caption" color={colors.coral}>
            {error}
          </Text>
        )}

        {isLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.fg} />
            <Text variant="caption" color={colors.fgSecondary}>
              GENERATING QR CODE...
            </Text>
          </View>
        )}

        <Button
          label={isLoading ? 'GENERATING...' : 'SAVE QR BLOCK'}
          onPress={handleGenerate}
          mode="primary"
          disabled={!data.trim() || isLoading}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sectionLabel: {
    letterSpacing: 1.5,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  chipSelected: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
