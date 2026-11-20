import { useState, useCallback, useMemo, useEffect } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Divider } from '../../components/ui/Divider';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { Stat } from '../../components/ui/Stat';
import { colors, spacing, radius } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';

function getDaysRemaining(isoDate: string): number | null {
  const target = new Date(isoDate);
  if (isNaN(target.getTime())) return null;
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  if (diff < 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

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

  useEffect(() => {
    emitRouteEvent({ name: 'dynamic_countdown_create_view', route: '/dynamic/countdown' });
  }, []);

  const daysRemaining = useMemo(() => getDaysRemaining(targetDate), [targetDate]);

  const handleCreate = useCallback(async () => {
    if (!targetDate.trim()) {
      return;
    }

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
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Creation failed');
    }
  }, [
    accentColor,
    backgroundColor,
    createBlock,
    expiredText,
    label,
    router,
    targetDate,
    textColor,
  ]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScreenHeader title="COUNTDOWN" showBack={true} fallbackHref="/dynamic" />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {daysRemaining !== null && (
          <>
            <View style={styles.statRow}>
              <Stat
                value={daysRemaining === 0 ? 'NOW' : String(daysRemaining)}
                label={daysRemaining === 0 ? 'Expired' : 'Days remaining'}
                coral
              />
            </View>
            <Divider />
          </>
        )}

        <Input
          label="Target Date (ISO 8601)"
          placeholder="2026-03-15T00:00:00Z"
          value={targetDate}
          onChangeText={(value) => {
            setError(null);
            setTargetDate(value);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        <Input
          label="Label"
          placeholder="e.g., Product Launch"
          value={label}
          onChangeText={(value) => {
            setError(null);
            setLabel(value);
          }}
          editable={!isLoading}
        />

        <Input
          label="Expired Text"
          placeholder="LIVE NOW"
          value={expiredText}
          onChangeText={(value) => {
            setError(null);
            setExpiredText(value);
          }}
          editable={!isLoading}
        />

        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          COLORS
        </Text>

        <Input
          label="Background"
          placeholder="#1E293B"
          value={backgroundColor}
          onChangeText={(value) => {
            setError(null);
            setBackgroundColor(value);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        <Input
          label="Text"
          placeholder="#FFFFFF"
          value={textColor}
          onChangeText={(value) => {
            setError(null);
            setTextColor(value);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        <Input
          label="Accent"
          placeholder="#3B82F6"
          value={accentColor}
          onChangeText={(value) => {
            setError(null);
            setAccentColor(value);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
        />

        {error ? (
          <View style={styles.errorCard}>
            <Text variant="title" style={styles.errorTitle}>
              Countdown creation failed
            </Text>
            <Text variant="body" color={colors.fgSecondary}>
              {error}
            </Text>
          </View>
        ) : !targetDate.trim() ? (
          <Text variant="body" color={colors.fgSecondary} style={styles.helperText}>
            Enter a target date to save this countdown block.
          </Text>
        ) : null}

        {isLoading && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={colors.fg} />
            <Text variant="caption" color={colors.fgSecondary}>
              CREATING COUNTDOWN...
            </Text>
          </View>
        )}

        <Button
          label={isLoading ? 'CREATING...' : 'SAVE COUNTDOWN'}
          onPress={handleCreate}
          mode="primary"
          disabled={!targetDate.trim() || isLoading}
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
  statRow: {
    paddingVertical: spacing.lg,
  },
  sectionLabel: {
    letterSpacing: 1.5,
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
