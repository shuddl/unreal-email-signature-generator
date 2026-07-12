import { useState, useCallback, useEffect } from 'react';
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
import { colors, spacing, radius, touchTarget } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';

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

  useEffect(() => {
    emitRouteEvent({ name: 'dynamic_qr_create_view', route: '/dynamic/qr' });
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!data.trim()) {
      return;
    }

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
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Generation failed');
    }
  }, [backgroundColor, createBlock, data, errorCorrection, foregroundColor, qrType, router, size]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="QR CODE" showBack={true} fallbackHref="/dynamic" />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          QR TYPE
        </Text>
        <View style={styles.chipRow}>
          {QR_TYPES.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => {
                setError(null);
                setQrType(item.value);
              }}
              style={[styles.chip, qrType === item.value && styles.chipSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected: qrType === item.value, disabled: isLoading }}
              accessibilityLabel={item.label}
              disabled={isLoading}
            >
              <Text variant="caption" color={qrType === item.value ? colors.bg : colors.fg}>
                {item.label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Data"
          placeholder={PLACEHOLDER_MAP[qrType]}
          value={data}
          onChangeText={(value) => {
            setError(null);
            setData(value);
          }}
          multiline
          numberOfLines={3}
          editable={!isLoading}
        />

        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          ERROR CORRECTION
        </Text>
        <View style={styles.chipRow}>
          {QR_ERROR_CORRECTIONS.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => {
                setError(null);
                setErrorCorrection(item.value);
              }}
              style={[styles.chip, errorCorrection === item.value && styles.chipSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected: errorCorrection === item.value, disabled: isLoading }}
              accessibilityLabel={item.label}
              disabled={isLoading}
            >
              <Text
                variant="caption"
                color={errorCorrection === item.value ? colors.bg : colors.fg}
              >
                {item.label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Size (px)"
          placeholder="200"
          value={size}
          onChangeText={(value) => {
            setError(null);
            setSize(value);
          }}
          keyboardType="numeric"
          editable={!isLoading}
        />

        <Input
          label="Foreground Color"
          placeholder="#000000"
          value={foregroundColor}
          onChangeText={(value) => {
            setError(null);
            setForegroundColor(value);
          }}
          autoCapitalize="none"
          editable={!isLoading}
        />

        <Input
          label="Background Color"
          placeholder="#FFFFFF"
          value={backgroundColor}
          onChangeText={(value) => {
            setError(null);
            setBackgroundColor(value);
          }}
          autoCapitalize="none"
          editable={!isLoading}
        />

        {error ? (
          <View style={styles.errorCard}>
            <Text variant="title" style={styles.errorTitle}>
              QR block creation failed
            </Text>
            <Text variant="body" color={colors.fgSecondary}>
              {error}
            </Text>
          </View>
        ) : !data.trim() ? (
          <Text variant="body" color={colors.fgSecondary} style={styles.helperText}>
            Enter QR data to save this block.
          </Text>
        ) : null}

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
    minHeight: touchTarget.min,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
  errorCard: {
    backgroundColor: colors.coralMuted,
    borderWidth: 1,
    borderColor: colors.coral,
    borderRadius: radius.none,
    padding: spacing.md,
    gap: spacing.xs,
  },
  errorTitle: {
    color: colors.fg,
    fontWeight: '700',
  },
  helperText: {
    marginTop: -spacing.xs,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
