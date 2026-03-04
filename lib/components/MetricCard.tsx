import { FC } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { spacing, borderRadius } from '../constants/theme';

// ─── Color palette ─────────────────────────────────────────────────────────────

const C = {
  surfaceVariant: '#1A1A2E',
  onSurfaceVariant: '#8888AA',
  primary: '#7C3AED',
  tertiary: '#10B981',
  tertiaryContainer: '#0A2018',
  error: '#FF4D6A',
  errorContainer: '#3D0020',
} as const;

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
  accentColor = C.primary,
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
            { backgroundColor: deltaPositive ? C.tertiaryContainer : C.errorContainer },
          ]}
        >
          <Text style={[styles.deltaText, { color: deltaPositive ? C.tertiary : C.error }]}>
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
    backgroundColor: C.surfaceVariant,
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
    color: C.onSurfaceVariant,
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
