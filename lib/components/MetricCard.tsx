import { FC } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, type } from '../constants/design';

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
  /** Stable selector for tests and automation */
  testID?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const MetricCard: FC<MetricCardProps> = ({
  label,
  value,
  delta,
  deltaPositive,
  accentColor = colors.coral,
  testID = 'metric-card',
}) => {
  const hasDelta = delta !== undefined && delta !== null;

  return (
    <View testID={testID} style={[styles.card, { borderLeftColor: accentColor }]}>
      <Text style={[styles.value, { color: accentColor }]} numberOfLines={1}>
        {value}
      </Text>

      {hasDelta && (
        <View
          style={[
            styles.deltaChip,
            {
              backgroundColor: deltaPositive ? colors.successMuted : colors.coralMuted,
            },
          ]}
        >
          <Text
            style={[
              styles.deltaText,
              { color: deltaPositive ? colors.success : colors.coral },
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
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    padding: spacing.md,
    gap: spacing.xs,
    minHeight: 80,
    justifyContent: 'center',
  },
  value: {
    ...type.headline,
  },
  label: {
    ...type.caption,
    color: colors.fgSecondary,
  },
  deltaChip: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
