import { useEffect } from 'react';
import { View, ScrollView, StyleSheet, Dimensions } from 'react-native';
import {
  Text,
  Card,
  Chip,
  SegmentedButtons,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { LineChart } from 'react-native-chart-kit';
import { useAnalyticsStore } from '../../../lib/stores/analytics';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { BreakdownItem, LinkSummary } from '../../../lib/types/analytics';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_PADDING = spacing.lg * 2;

export default function AnalyticsScreen() {
  const { colors } = useTheme();

  const summary = useAnalyticsStore((s) => s.summary);
  const selectedSignatureId = useAnalyticsStore((s) => s.selectedSignatureId);
  const dateRange = useAnalyticsStore((s) => s.dateRange);
  const isLoading = useAnalyticsStore((s) => s.isLoading);
  const error = useAnalyticsStore((s) => s.error);
  const loadSummary = useAnalyticsStore((s) => s.loadSummary);
  const setSignatureFilter = useAnalyticsStore((s) => s.setSignatureFilter);
  const setDateRange = useAnalyticsStore((s) => s.setDateRange);

  const signatures = useSignatureStore((s) => s.signatures);
  const loadSignatures = useSignatureStore((s) => s.loadSignatures);

  // Load data on mount
  useEffect(() => {
    loadSignatures();
    loadSummary();
  }, []);

  // Reload when filters change
  useEffect(() => {
    loadSummary();
  }, [selectedSignatureId, dateRange]);

  // --- Loading state ---
  if (isLoading && !summary) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator testID="analytics-loading" size="large" />
      </View>
    );
  }

  // --- Error state ---
  if (error && !summary) {
    return (
      <View style={styles.centered}>
        <Text variant="bodyLarge" style={{ color: colors.error }}>
          {error}
        </Text>
      </View>
    );
  }

  // --- Empty state ---
  if (!summary) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall">No Analytics Data</Text>
        <Text variant="bodyMedium" style={styles.subtext}>
          Analytics will appear here once your signatures start receiving views.
        </Text>
      </View>
    );
  }

  // --- Data state ---
  const { totals, dailySeries, topLinks, deviceBreakdown, emailClientBreakdown } = summary;

  // Prepare chart data: last 7 data points
  const chartSlice = dailySeries.slice(-7);
  const chartLabels = chartSlice.map((d) => d.day.slice(5)); // "MM-DD"
  const opensData = chartSlice.map((d) => d.opens);
  const clicksData = chartSlice.map((d) => d.clicks);

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        data: opensData.length > 0 ? opensData : [0],
        color: () => colors.primary,
        strokeWidth: 2,
      },
      {
        data: clicksData.length > 0 ? clicksData : [0],
        color: () => colors.tertiary,
        strokeWidth: 2,
      },
    ],
    legend: ['Opens', 'Clicks'],
  };

  const chartConfig = {
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    decimalCount: 0,
    color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
    labelColor: () => colors.onSurfaceVariant,
    propsForDots: {
      r: '4',
    },
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <Text variant="headlineSmall" style={styles.header}>
        Analytics
      </Text>

      {/* Signature Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
      >
        <Chip
          selected={selectedSignatureId === null}
          onPress={() => setSignatureFilter(null)}
          style={styles.chip}
        >
          All Signatures
        </Chip>
        {signatures.map((sig) => (
          <Chip
            key={sig.id}
            selected={selectedSignatureId === sig.id}
            onPress={() => setSignatureFilter(sig.id)}
            style={styles.chip}
          >
            {sig.name}
          </Chip>
        ))}
      </ScrollView>

      {/* Date Range Toggle */}
      <SegmentedButtons
        value={String(dateRange)}
        onValueChange={(val) => setDateRange(Number(val))}
        buttons={[
          { value: '7', label: '7d' },
          { value: '30', label: '30d' },
          { value: '90', label: '90d' },
        ]}
        style={styles.segmented}
      />

      {/* Summary Cards */}
      <View style={styles.cardRow}>
        <SummaryCard label="Opens" value={totals.opens} color={colors.primary} />
        <SummaryCard label="Unique Opens" value={totals.uniqueOpens} color={colors.primary} />
      </View>
      <View style={styles.cardRow}>
        <SummaryCard label="Clicks" value={totals.clicks} color={colors.primary} />
        <SummaryCard label="Unique Clicks" value={totals.uniqueClicks} color={colors.primary} />
      </View>

      {/* Daily Trend Chart */}
      {chartSlice.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Daily Trend
            </Text>
            <LineChart
              data={chartData}
              width={SCREEN_WIDTH - CHART_PADDING - spacing.lg}
              height={220}
              chartConfig={chartConfig}
              bezier
              style={styles.chart}
            />
          </Card.Content>
        </Card>
      )}

      {/* Top Links */}
      {topLinks.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Top Links
            </Text>
            {topLinks.map((link, i) => (
              <LinkRow key={`${link.url}-${i}`} link={link} />
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Device Breakdown */}
      {deviceBreakdown.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Device Breakdown
            </Text>
            {deviceBreakdown.map((item) => (
              <BreakdownRow key={item.name} item={item} />
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Email Client Breakdown */}
      {emailClientBreakdown.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Email Client Breakdown
            </Text>
            {emailClientBreakdown.map((item) => (
              <BreakdownRow key={item.name} item={item} />
            ))}
          </Card.Content>
        </Card>
      )}
    </ScrollView>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <Card style={styles.summaryCard}>
      <Card.Content style={styles.summaryCardContent}>
        <Text variant="headlineMedium" style={{ color }}>
          {value}
        </Text>
        <Text variant="bodySmall" style={styles.summaryLabel}>
          {label}
        </Text>
      </Card.Content>
    </Card>
  );
}

function LinkRow({ link }: { link: LinkSummary }) {
  return (
    <View style={styles.listRow}>
      <View style={styles.listRowText}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {link.label ?? link.url}
        </Text>
        {link.label && (
          <Text variant="bodySmall" style={styles.subtext} numberOfLines={1}>
            {link.url}
          </Text>
        )}
      </View>
      <Text variant="titleSmall">{link.clicks}</Text>
    </View>
  );
}

function BreakdownRow({ item }: { item: BreakdownItem }) {
  return (
    <View style={styles.listRow}>
      <Text variant="bodyMedium" style={styles.listRowText}>
        {item.name}
      </Text>
      <Text variant="titleSmall">{item.count}</Text>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.md,
  },
  filterRow: {
    marginBottom: spacing.md,
  },
  filterContent: {
    gap: spacing.sm,
  },
  chip: {
    marginRight: spacing.xs,
  },
  segmented: {
    marginBottom: spacing.lg,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  summaryCard: {
    flex: 1,
    borderRadius: borderRadius.md,
  },
  summaryCardContent: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  summaryLabel: {
    color: '#64748B',
    marginTop: spacing.xs,
  },
  card: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
  },
  cardTitle: {
    marginBottom: spacing.md,
  },
  chart: {
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  listRowText: {
    flex: 1,
    marginRight: spacing.md,
  },
  subtext: {
    color: '#64748B',
    marginTop: spacing.xs,
  },
});
