import { FC } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { appTheme } from '../theme';
import { spacing, borderRadius } from '../constants/theme';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MetricCardProps {
  /** Short descriptor below the value */
  label: string;
  /** Primary metric value (string so caller controls formatting) */
  value: string | number;
  /** Optional delta amount — shown as chip when provided */
  delta?: number;
  /** Controls delta chip color: true = green, false = red */
  deltaPositive?: boolean;
  /** Left-border accent color */
  accentColor?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const MetricCard: FC<MetricCardProps> = ({
  label,
  value,
  delta,
  deltaPositive,
  accentColor = appTheme.colors.primary,
}) => {
  const hasDelta = delta !== undefined && delta !== null;

  return (
    <View style={[styles.card, { borderLeftColor: accentColor }]}>
      <Text style={[styles.value, { color: accentColor }]} numberOfLines={1}>
        {value}
      </Text>

      {hasDelta && (
        <View
          style={[
            styles.deltaChip,
            {
              backgroundColor: deltaPositive
                ? appTheme.colors.tertiaryContainer
                : appTheme.colors.errorContainer,
            },
          ]}
        >
          <Text
            style={[
              styles.deltaText,
              { color: deltaPositive ? appTheme.colors.tertiary : appTheme.colors.error },
            ]}
          >
            {deltaPositive ? '+' : ''}
            {delta}
          </Text>
        </View>
      )}

      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: appTheme.colors.surfaceVariant,
    borderRadius: borderRadius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.xs,
    minHeight: 80,
    justifyContent: 'center',
  },
  value: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    color: appTheme.colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  deltaChip: {
    alignSelf: 'flex-start',
    borderRadius: borderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
