import { useState, useCallback, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Text,
  Pressable,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { QR_TYPES, QR_ERROR_CORRECTIONS, DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';
import type { QrType, QrErrorCorrection } from '../../lib/types/dynamic-block';
import { colors, radius, spacing, touchTarget, type } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text style={styles.routeStateBadgeText}>{eyebrow}</Text>
      </View>
      <Text style={styles.routeStateTitle}>{title}</Text>
      <Text style={styles.routeStateBody}>{body}</Text>
      <TouchableOpacity
        style={styles.routeStateAction}
        onPress={onAction}
        accessibilityLabel={actionLabel}
      >
        <Text style={styles.routeStateActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function EditDynamicBlockScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, updateBlock, isLoading } = useDynamicBlockStore();
  const block = blocks.find((b) => b.id === id);

  useEffect(() => {
    if (!id) return;
    emitRouteEvent({ name: 'dynamic_edit_view', route: '/dynamic/edit', entityId: id });
  }, [id]);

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
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => goBackOrFallback(router, '/dynamic')}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>{'<'} Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Block</Text>
          <View style={styles.backBtn} />
        </View>
        <RouteStatePanel
          eyebrow="Missing block"
          title="Dynamic block not found"
          body="This block is no longer available to edit. Return to the dynamic block list and pick another live block."
          actionLabel="Back to blocks"
          onAction={() => router.replace('/dynamic')}
        />
      </View>
    );
  }

  const typeLabel =
    DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBackOrFallback(router, '/dynamic')}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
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
                  testID={`dynamic-edit-qr-type-${type.value}`}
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
              testID="dynamic-edit-input-data"
              style={styles.input}
              placeholder="Enter data"
              placeholderTextColor={colors.fgSecondary}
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
                  <Text
                    style={[
                      styles.chipText,
                      errorCorrection === ec.value && styles.chipTextSelected,
                    ]}
                  >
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
              placeholderTextColor={colors.fgSecondary}
            />

            <Text style={styles.fieldLabel}>Foreground Color</Text>
            <TextInput
              style={styles.input}
              value={foregroundColor}
              onChangeText={setForegroundColor}
              autoCapitalize="none"
              placeholderTextColor={colors.fgSecondary}
            />
            <Text style={styles.fieldLabel}>Background Color</Text>
            <TextInput
              style={styles.input}
              value={qrBackgroundColor}
              onChangeText={setQrBackgroundColor}
              autoCapitalize="none"
              placeholderTextColor={colors.fgSecondary}
            />
          </>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Target Date</Text>
            <TextInput
              style={styles.input}
              placeholder="2026-03-15T00:00:00Z"
              placeholderTextColor={colors.fgSecondary}
              value={targetDate}
              onChangeText={setTargetDate}
              autoCapitalize="none"
            />

            <Text style={styles.sectionTitle}>Label</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Product Launch"
              placeholderTextColor={colors.fgSecondary}
              value={label}
              onChangeText={setLabel}
            />

            <Text style={styles.sectionTitle}>Expired Text</Text>
            <TextInput
              style={styles.input}
              placeholder="LIVE NOW"
              placeholderTextColor={colors.fgSecondary}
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
              placeholderTextColor={colors.fgSecondary}
            />
            <Text style={styles.fieldLabel}>Text</Text>
            <TextInput
              style={styles.input}
              value={textColor}
              onChangeText={setTextColor}
              autoCapitalize="none"
              placeholderTextColor={colors.fgSecondary}
            />
            <Text style={styles.fieldLabel}>Accent</Text>
            <TextInput
              style={styles.input}
              value={accentColor}
              onChangeText={setAccentColor}
              autoCapitalize="none"
              placeholderTextColor={colors.fgSecondary}
            />
          </>
        )}

        <Pressable
          testID="dynamic-edit-save-button"
          style={({ pressed }) => [
            styles.saveBtn,
            (saving || isLoading) && styles.saveBtnDisabled,
            pressed && styles.saveBtnPressed,
          ]}
          onPress={handleSave}
          disabled={saving}
          accessibilityLabel="Save Changes"
        >
          {saving ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
          )}
        </Pressable>

        {error ? (
          <View style={styles.snackbar}>
            <Text style={styles.snackbarText}>{error}</Text>
            <TouchableOpacity
              onPress={() => setError(null)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss error"
            >
              <Text style={styles.snackbarDismiss}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {success ? (
          <View style={[styles.snackbar, styles.snackbarSuccess]}>
            <Text style={styles.snackbarText}>Saved successfully</Text>
            <TouchableOpacity
              onPress={() => setSuccess(false)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss success message"
            >
              <Text style={styles.snackbarDismiss}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.bg,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: radius.pill,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateBadgeText: {
    ...type.caption,
    color: colors.coral,
    fontWeight: '700',
  },
  routeStateTitle: {
    ...type.headline,
    color: colors.fg,
    textAlign: 'center',
  },
  routeStateBody: {
    ...type.body,
    color: colors.fgSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateAction: {
    marginTop: spacing.sm,
    minHeight: touchTarget.min,
    backgroundColor: colors.fg,
    borderRadius: radius.none,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  routeStateActionText: {
    ...type.body,
    color: colors.white,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { width: 60, minHeight: touchTarget.min, justifyContent: 'center' },
  backText: { ...type.body, color: colors.coral, fontWeight: '600' },
  headerTitle: { ...type.title, fontWeight: '600', color: colors.fg },
  headlineSmall: { ...type.headline, color: colors.fg },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: {
    ...type.title,
    fontWeight: '600',
    color: colors.fg,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  fieldLabel: {
    ...type.caption,
    color: colors.fgSecondary,
    marginBottom: 4,
    marginTop: spacing.xs,
  },
  input: {
    minHeight: touchTarget.min,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.fg,
    ...type.body,
    marginBottom: spacing.sm,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: touchTarget.min,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.none,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  chipSelected: {
    backgroundColor: colors.coralMuted,
    borderColor: colors.coral,
  },
  chipText: { ...type.body, color: colors.fgSecondary, fontWeight: '500' },
  chipTextSelected: { color: colors.coral, fontWeight: '700' },
  saveBtn: {
    minHeight: touchTarget.min,
    backgroundColor: colors.fg,
    borderRadius: radius.none,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnPressed: { opacity: 0.85 },
  saveBtnText: { ...type.title, color: colors.white, fontWeight: '700' },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.coralMuted,
    borderRadius: radius.none,
    borderWidth: 1,
    borderColor: colors.coral,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  snackbarSuccess: { backgroundColor: colors.successMuted, borderColor: colors.success },
  snackbarText: { ...type.body, color: colors.fg, flex: 1 },
  snackbarDismiss: { ...type.body, color: colors.coral, marginLeft: spacing.sm },
});
