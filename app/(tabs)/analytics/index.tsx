import { useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Dimensions, Alert, Platform } from 'react-native';
import {
  Text,
  Card,
  Chip,
  SegmentedButtons,
  ActivityIndicator,
  Button,
  useTheme,
} from 'react-native-paper';
import { LineChart } from 'react-native-chart-kit';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { useAnalyticsStore } from '../../../lib/stores/analytics';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import { appTheme } from '../../../lib/theme';
import type { BreakdownItem, LinkSummary, BannerPerformance } from '../../../lib/types/analytics';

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
  }, [loadSignatures, loadSummary]);

  // Reload when filters change
  useEffect(() => {
    loadSummary();
  }, [selectedSignatureId, dateRange]);

  // --- Export CSV ---
  const handleExportCSV = useCallback(async () => {
    if (!summary) return;

    const rows = [
      ['Date', 'Opens', 'Clicks'],
      ...summary.dailySeries.map((d) => [d.day, String(d.opens), String(d.clicks)]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const csvFile = new File(Paths.cache, 'analytics-export.csv');
    csvFile.write(csv);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(csvFile.uri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
      });
    } else {
      Alert.alert('Export', 'CSV saved to app cache.');
    }
  }, [summary]);

  // --- Export PDF ---
  const handleExportPDF = useCallback(async () => {
    if (!summary) return;

    const { totals, dailySeries, deviceBreakdown, emailClientBreakdown, geoBreakdown } = summary;

    const seriesRows = dailySeries
      .map((d) => `<tr><td>${d.day}</td><td>${d.opens}</td><td>${d.clicks}</td></tr>`)
      .join('');

    const breakdownRows = (items: BreakdownItem[]) =>
      items.map((i) => `<tr><td>${i.name}</td><td>${i.count}</td></tr>`).join('');

    const html = `
      <html><head><style>
        body { font-family: -apple-system, sans-serif; padding: 24px; }
        h1 { color: #2563EB; } h2 { color: #334155; margin-top: 24px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th, td { text-align: left; padding: 6px 12px; border-bottom: 1px solid #E2E8F0; }
        th { background: #F1F5F9; font-weight: 600; }
        .summary { display: flex; gap: 24px; margin: 16px 0; }
        .stat { text-align: center; }
        .stat-value { font-size: 28px; font-weight: bold; color: #2563EB; }
        .stat-label { color: #64748B; font-size: 13px; }
      </style></head><body>
        <h1>Email Siggy Analytics Report</h1>
        <p>Period: Last ${dateRange} days</p>
        <div class="summary">
          <div class="stat"><div class="stat-value">${totals.opens}</div><div class="stat-label">Opens (${totals.uniqueOpens} unique)</div></div>
          <div class="stat"><div class="stat-value">${totals.clicks}</div><div class="stat-label">Clicks (${totals.uniqueClicks} unique)</div></div>
        </div>
        <h2>Daily Breakdown</h2>
        <table><thead><tr><th>Date</th><th>Opens</th><th>Clicks</th></tr></thead><tbody>${seriesRows}</tbody></table>
        <h2>Device Breakdown</h2>
        <table><thead><tr><th>Device</th><th>Count</th></tr></thead><tbody>${breakdownRows(deviceBreakdown)}</tbody></table>
        <h2>Email Client Breakdown</h2>
        <table><thead><tr><th>Client</th><th>Count</th></tr></thead><tbody>${breakdownRows(emailClientBreakdown)}</tbody></table>
        <h2>Geographic Breakdown</h2>
        <table><thead><tr><th>Country</th><th>Count</th></tr></thead><tbody>${breakdownRows(geoBreakdown)}</tbody></table>
      </body></html>
    `;

    const { uri } = await Print.printToFileAsync({ html });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } else {
      Alert.alert('Export', 'PDF saved.');
    }
  }, [summary, dateRange]);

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
  const {
    totals,
    dailySeries,
    topLinks,
    deviceBreakdown,
    emailClientBreakdown,
    geoBreakdown,
    bannerPerformance,
  } = summary;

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

  // Sparkline config — minimal chart for summary cards
  const sparklineConfig = {
    backgroundGradientFrom: 'transparent',
    backgroundGradientTo: 'transparent',
    fillShadowGradientFrom: 'transparent',
    fillShadowGradientTo: 'transparent',
    color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
    strokeWidth: 1.5,
    propsForDots: { r: '0' },
    propsForBackgroundLines: { stroke: 'transparent' },
  };

  // Compute percent change (current half vs previous half of series)
  function computeTrend(series: number[]): number | null {
    if (series.length < 2) return null;
    const mid = Math.floor(series.length / 2);
    const prevHalf = series.slice(0, mid);
    const currHalf = series.slice(mid);
    const prevSum = prevHalf.reduce((a, b) => a + b, 0);
    const currSum = currHalf.reduce((a, b) => a + b, 0);
    if (prevSum === 0) return currSum > 0 ? 100 : 0;
    return Math.round(((currSum - prevSum) / prevSum) * 100);
  }

  const opensTrend = computeTrend(dailySeries.map((d) => d.opens));
  const clicksTrend = computeTrend(dailySeries.map((d) => d.clicks));

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text variant="headlineSmall" style={styles.header}>
          Analytics
        </Text>
        <View style={styles.exportRow}>
          <Button
            mode="outlined"
            compact
            onPress={handleExportCSV}
            icon="file-delimited"
            style={styles.exportBtn}
          >
            CSV
          </Button>
          <Button
            mode="outlined"
            compact
            onPress={handleExportPDF}
            icon="file-document"
            style={styles.exportBtn}
          >
            PDF
          </Button>
        </View>
      </View>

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

      {/* Summary Cards with Sparklines + Trend */}
      <View style={styles.cardRow}>
        <SummaryCard
          label="Opens"
          value={totals.opens}
          uniqueValue={totals.uniqueOpens}
          color={colors.primary}
          sparkData={dailySeries.map((d) => d.opens)}
          sparkConfig={sparklineConfig}
          trend={opensTrend}
        />
        <SummaryCard
          label="Clicks"
          value={totals.clicks}
          uniqueValue={totals.uniqueClicks}
          color={colors.tertiary}
          sparkData={dailySeries.map((d) => d.clicks)}
          sparkConfig={sparklineConfig}
          trend={clicksTrend}
        />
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

      {/* Banner Performance */}
      {bannerPerformance.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Banner Performance
            </Text>
            {bannerPerformance.map((banner) => (
              <BannerRow key={banner.id} banner={banner} />
            ))}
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

      {/* Geographic Breakdown */}
      {geoBreakdown.length > 0 && (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Geographic Breakdown
            </Text>
            {geoBreakdown.map((item) => (
              <BreakdownRow key={item.name} item={item} />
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

function SummaryCard({
  label,
  value,
  uniqueValue,
  color,
  sparkData,
  sparkConfig,
  trend,
}: {
  label: string;
  value: number;
  uniqueValue: number;
  color: string;
  sparkData: number[];
  sparkConfig: object;
  trend: number | null;
}) {
  const hasSparkData = sparkData.length >= 2 && sparkData.some((v) => v > 0);
  const trendColor =
    trend !== null && trend >= 0 ? appTheme.colors.successDark : appTheme.colors.error;
  const trendPrefix = trend !== null && trend >= 0 ? '+' : '';

  return (
    <Card style={styles.summaryCard}>
      <Card.Content style={styles.summaryCardContent}>
        <Text variant="headlineMedium" style={{ color }}>
          {value.toLocaleString()}
        </Text>
        <Text variant="bodySmall" style={styles.summaryLabel}>
          {label} ({uniqueValue.toLocaleString()} unique)
        </Text>
        {trend !== null && (
          <Text variant="labelSmall" style={{ color: trendColor, marginTop: 2 }}>
            {trendPrefix}
            {trend}%
          </Text>
        )}
        {hasSparkData && (
          <LineChart
            data={{
              labels: [],
              datasets: [{ data: sparkData.length > 0 ? sparkData : [0] }],
            }}
            width={120}
            height={40}
            chartConfig={sparkConfig}
            withHorizontalLabels={false}
            withVerticalLabels={false}
            withDots={false}
            withInnerLines={false}
            withOuterLines={false}
            bezier
            style={styles.sparkline}
          />
        )}
      </Card.Content>
    </Card>
  );
}

function BannerRow({ banner }: { banner: BannerPerformance }) {
  return (
    <View style={styles.listRow}>
      <View style={styles.listRowText}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {banner.prompt}
        </Text>
        <Text variant="bodySmall" style={styles.subtext}>
          {banner.impressions.toLocaleString()} impressions · {banner.clicks.toLocaleString()}{' '}
          clicks
        </Text>
      </View>
      <Text variant="titleSmall" style={styles.ctrBadge}>
        {banner.ctr}% CTR
      </Text>
    </View>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  header: {},
  exportRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  exportBtn: {
    borderRadius: borderRadius.sm,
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
    color: appTheme.colors.textSecondary,
    marginTop: spacing.xs,
  },
  sparkline: {
    marginTop: spacing.xs,
    paddingRight: 0,
    borderRadius: 0,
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
    borderBottomColor: appTheme.colors.border,
  },
  listRowText: {
    flex: 1,
    marginRight: spacing.md,
  },
  ctrBadge: {
    color: appTheme.colors.primary,
    fontWeight: '600',
  },
  subtext: {
    color: appTheme.colors.textSecondary,
    marginTop: spacing.xs,
  },
});
