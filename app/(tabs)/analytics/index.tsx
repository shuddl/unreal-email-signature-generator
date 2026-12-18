import { useEffect, useCallback, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Dimensions,
  Alert,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-chart-kit';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { useAnalyticsStore } from '../../../lib/stores/analytics';
import { computeMetrics } from '../../../lib/analytics/computed';
import { useAnalyticsInsightsStore } from '../../../lib/stores/analytics-insights';
import { useSignatureStore } from '../../../lib/stores/signatures';
import {
  Text,
  ScreenHeader,
  Stat,
  Divider,
  ListItem,
  EmptyState,
  StatusBanner,
} from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import type { BreakdownItem, LinkSummary, BannerPerformance } from '../../../lib/types/analytics';
import type { InsightRecord, InsightType } from '../../../lib/stores/analytics-insights';

const SCREEN_WIDTH = Dimensions.get('window').width;

// ─── Export helpers ───────────────────────────────────────────────────────────

async function exportCSV(
  summary: NonNullable<ReturnType<typeof useAnalyticsStore.getState>['summary']>
) {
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
}

async function exportPDF(
  summary: NonNullable<ReturnType<typeof useAnalyticsStore.getState>['summary']>,
  dateRange: number
) {
  const { totals, dailySeries, deviceBreakdown, emailClientBreakdown, geoBreakdown } = summary;
  const seriesRows = dailySeries
    .map((d) => `<tr><td>${d.day}</td><td>${d.opens}</td><td>${d.clicks}</td></tr>`)
    .join('');
  const breakdownRows = (items: BreakdownItem[]) =>
    items.map((i) => `<tr><td>${i.name}</td><td>${i.count}</td></tr>`).join('');
  const html = `<html><head><style>
    body{font-family:-apple-system,sans-serif;padding:24px}
    h1{color:#E8614A}h2{color:#0A0A0A;margin-top:24px}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th,td{text-align:left;padding:6px 12px;border-bottom:1px solid #eee}
    th{background:#F7F7F7;font-weight:600}
  </style></head><body>
    <h1>ANALYTICS REPORT</h1>
    <p>Period: Last ${dateRange} days</p>
    <p>Opens: ${totals.opens} (${totals.uniqueOpens} unique) · Clicks: ${totals.clicks} (${totals.uniqueClicks} unique)</p>
    <h2>DAILY</h2>
    <table><thead><tr><th>Date</th><th>Opens</th><th>Clicks</th></tr></thead><tbody>${seriesRows}</tbody></table>
    <h2>DEVICE</h2>
    <table><thead><tr><th>Device</th><th>Count</th></tr></thead><tbody>${breakdownRows(deviceBreakdown)}</tbody></table>
    <h2>EMAIL CLIENT</h2>
    <table><thead><tr><th>Client</th><th>Count</th></tr></thead><tbody>${breakdownRows(emailClientBreakdown)}</tbody></table>
    <h2>GEOGRAPHIC</h2>
    <table><thead><tr><th>Country</th><th>Count</th></tr></thead><tbody>${breakdownRows(geoBreakdown)}</tbody></table>
  </body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  } else {
    Alert.alert('Export', 'PDF saved.');
  }
}

// ─── Insight type → color mapping ────────────────────────────────────────────
// win=green, warning=amber, opportunity=violet, action=cyan
// These specific hex values are specified in the feature requirements.

const INSIGHT_COLORS: Record<InsightType, string> = {
  win: '#10B981',
  warning: '#F59E0B',
  opportunity: '#7C3AED',
  action: '#06B6D4',
};

const INSIGHT_LABELS: Record<InsightType, string> = {
  win: 'WIN',
  warning: 'WARNING',
  opportunity: 'OPPORTUNITY',
  action: 'ACTION',
};

// ─── AI Insights Section ─────────────────────────────────────────────────────

function AIInsightsSection() {
  const { insights, isLoading, error, lastGeneratedAt, generateInsights, markAsRead } =
    useAnalyticsInsightsStore();
  const [generateError, setGenerateError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    setGenerateError(null);
    try {
      await generateInsights('30d');
    } catch {
      setGenerateError('Failed to generate insights. Please try again.');
    }
  }, [generateInsights]);

  // Compute "last updated X minutes ago" label
  const lastUpdatedLabel = lastGeneratedAt
    ? (() => {
        const diffMs = Date.now() - new Date(lastGeneratedAt).getTime();
        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins < 1) return 'Just now';
        if (diffMins === 1) return '1 minute ago';
        if (diffMins < 60) return `${diffMins} minutes ago`;
        const diffHrs = Math.floor(diffMins / 60);
        return diffHrs === 1 ? '1 hour ago' : `${diffHrs} hours ago`;
      })()
    : null;

  return (
    <>
      <Divider />
      <View style={insightStyles.headerRow}>
        <Text variant="caption" color={colors.fgSecondary} style={insightStyles.sectionLabel}>
          AI INSIGHTS
        </Text>
        <Pressable
          onPress={handleGenerate}
          style={insightStyles.generateBtn}
          accessibilityRole="button"
          accessibilityLabel="Generate AI insights"
          accessibilityState={{ busy: isLoading }}
        >
          <Text variant="caption" color={colors.coral}>
            {isLoading ? 'THINKING…' : 'GENERATE'}
          </Text>
        </Pressable>
      </View>

      {lastUpdatedLabel && (
        <View style={insightStyles.timestampRow}>
          <Text variant="caption" color={colors.fgSecondary}>
            Last updated {lastUpdatedLabel}
          </Text>
        </View>
      )}

      {error || generateError ? (
        <View style={insightStyles.errorRow}>
          <StatusBanner
            variant="error"
            eyebrow="Insight issue"
            title="Insights generation failed"
            body={generateError ?? error ?? ''}
            actionLabel="RETRY"
            onAction={() => {
              void handleGenerate();
            }}
          />
        </View>
      ) : null}

      {/* Loading skeletons — 3 placeholder cards while AI thinks */}
      {isLoading && (
        <View style={insightStyles.skeletonContainer} testID="insights-loading">
          {[0, 1, 2].map((i) => (
            <View key={i} style={insightStyles.skeletonCard}>
              <View style={insightStyles.skeletonLine} />
              <View style={[insightStyles.skeletonLine, insightStyles.skeletonLineShort]} />
            </View>
          ))}
        </View>
      )}

      {/* Insight cards */}
      {!isLoading && insights.length > 0 && (
        <View style={insightStyles.insightList} testID="insights-list">
          {insights.map((ins) => (
            <InsightCard key={ins.id} insight={ins} onPress={() => markAsRead(ins.id)} />
          ))}
        </View>
      )}

      {/* Empty state — only show when not loading and not yet generated */}
      {!isLoading && insights.length === 0 && !error && lastGeneratedAt === null && (
        <View style={insightStyles.emptyRow}>
          <Text variant="caption" color={colors.fgSecondary}>
            TAP GENERATE TO ANALYZE YOUR LAST 30 DAYS.
          </Text>
        </View>
      )}
    </>
  );
}

// ─── Insight Card ─────────────────────────────────────────────────────────────

function InsightCard({ insight, onPress }: { insight: InsightRecord; onPress: () => void }) {
  const accentColor = INSIGHT_COLORS[insight.type];
  const typeLabel = INSIGHT_LABELS[insight.type];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        insightStyles.card,
        { borderLeftColor: accentColor },
        pressed && insightStyles.cardPressed,
        insight.isRead && insightStyles.cardRead,
      ]}
      testID={`insight-card-${insight.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${typeLabel} insight: ${insight.title}`}
      accessibilityState={{ selected: insight.isRead }}
    >
      <View style={insightStyles.cardHeader}>
        <Text variant="caption" style={[insightStyles.typeLabel, { color: accentColor }]}>
          {typeLabel}
        </Text>
        {!insight.isRead && (
          <View style={[insightStyles.unreadDot, { backgroundColor: accentColor }]} />
        )}
      </View>
      <Text variant="title" style={insightStyles.insightTitle}>
        {insight.title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={insightStyles.insightDesc}>
        {insight.description}
      </Text>
      {insight.suggestedAction && (
        <View style={insightStyles.actionChip}>
          <Text variant="caption" color={colors.coral}>
            {insight.suggestedAction}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const insightStyles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sectionLabel: {},
  generateBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 0.5,
    borderColor: colors.coral,
  },
  timestampRow: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  errorRow: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  skeletonContainer: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  skeletonCard: {
    padding: spacing.md,
    borderWidth: 0.5,
    borderColor: colors.border,
    borderLeftWidth: 3,
    borderLeftColor: colors.border,
    gap: spacing.sm,
  },
  skeletonLine: {
    height: 12,
    backgroundColor: colors.surface,
    width: '80%',
  },
  skeletonLineShort: {
    width: '55%',
  },
  insightList: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  emptyRow: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  // Card
  card: {
    padding: spacing.md,
    borderWidth: 0.5,
    borderColor: colors.border,
    borderLeftWidth: 3,
    gap: spacing.xs,
  },
  cardPressed: {
    opacity: 0.75,
  },
  cardRead: {
    opacity: 0.65,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  typeLabel: {
    letterSpacing: 1.5,
  },
  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  insightTitle: {
    fontWeight: '600',
  },
  insightDesc: {
    lineHeight: 20,
  },
  actionChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 0.5,
    borderColor: colors.coral,
    marginTop: spacing.xs,
  },
});

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AnalyticsScreen() {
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

  useEffect(() => {
    loadSignatures();
    loadSummary();
  }, [loadSignatures, loadSummary]);

  useEffect(() => {
    loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSignatureId, dateRange]);

  const handleExport = useCallback(async () => {
    if (!summary) return;
    Alert.alert('Export', 'Choose format', [
      { text: 'CSV', onPress: () => exportCSV(summary) },
      { text: 'PDF', onPress: () => exportPDF(summary, dateRange) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [summary, dateRange]);

  // ── Loading ──
  if (isLoading && !summary) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="ANALYTICS"
          showBack
          fallbackHref="/command"
          action={{ label: 'EXPORT', onPress: handleExport }}
        />
        <View style={styles.centered}>
          <ActivityIndicator testID="analytics-loading" size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Error ──
  if (error && !summary) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="ANALYTICS"
          showBack
          fallbackHref="/command"
          action={{ label: 'EXPORT', onPress: handleExport }}
        />
        <View style={styles.centered}>
          <StatusBanner
            variant="error"
            eyebrow="Load issue"
            title="Analytics failed to load"
            body={error}
            actionLabel="RETRY"
            onAction={() => {
              void loadSummary();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  // ── Empty ──
  if (!summary) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="ANALYTICS"
          showBack
          fallbackHref="/command"
          action={{ label: 'EXPORT', onPress: handleExport }}
        />
        <EmptyState message={'NO DATA\nYET.'} />
      </SafeAreaView>
    );
  }

  const {
    totals,
    dailySeries,
    topLinks,
    deviceBreakdown,
    emailClientBreakdown,
    geoBreakdown,
    bannerPerformance,
  } = summary;

  // Chart data — last 7 points
  const chartSlice = dailySeries.slice(-7);
  const chartLabels = chartSlice.map((d) => d.day.slice(5));
  const opensData = chartSlice.map((d) => d.opens);
  const clicksData = chartSlice.map((d) => d.clicks);

  const chartData = {
    labels: chartLabels,
    datasets: [
      { data: opensData.length > 0 ? opensData : [0], color: () => colors.fg, strokeWidth: 2 },
      { data: clicksData.length > 0 ? clicksData : [0], color: () => colors.coral, strokeWidth: 2 },
    ],
    legend: ['OPENS', 'CLICKS'],
  };

  const chartConfig = {
    backgroundGradientFrom: colors.bg,
    backgroundGradientTo: colors.bg,
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(10,10,10,${opacity})`,
    labelColor: () => colors.fgSecondary,
    propsForDots: { r: '3', fill: colors.fg },
    propsForBackgroundLines: { stroke: colors.border },
  };

  // Click rate
  const clickRate =
    totals.opens > 0 ? `${((totals.clicks / totals.opens) * 100).toFixed(1)}%` : '—';

  // Derived engagement metrics (pure, unit-tested in lib/analytics/computed)
  const computed = computeMetrics(dailySeries, totals);

  // Date range options
  const DATE_RANGES: { value: number; label: string }[] = [
    { value: 7, label: '7D' },
    { value: 30, label: '30D' },
    { value: 90, label: '90D' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="ANALYTICS"
        showBack
        fallbackHref="/command"
        action={{ label: 'EXPORT', onPress: handleExport }}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Signature filter ──────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setSignatureFilter(null)}
            accessibilityRole="tab"
            accessibilityLabel="Filter to all signatures"
            accessibilityState={{ selected: selectedSignatureId === null }}
          >
            <Text
              variant="body"
              color={selectedSignatureId === null ? colors.fg : colors.fgSecondary}
            >
              ALL
            </Text>
          </Pressable>
          {signatures.map((sig) => (
            <View key={sig.id} style={styles.filterItem}>
              <Text variant="body" color={colors.coral}>
                {' · '}
              </Text>
              <Pressable
                onPress={() => setSignatureFilter(sig.id)}
                accessibilityRole="tab"
                accessibilityLabel={`Filter to ${sig.name}`}
                accessibilityState={{ selected: selectedSignatureId === sig.id }}
              >
                <Text
                  variant="body"
                  color={selectedSignatureId === sig.id ? colors.fg : colors.fgSecondary}
                >
                  {sig.name.toUpperCase()}
                </Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>

        {/* ── Date range ────────────────────────────────────────────────── */}
        <View style={styles.dateRangeRow}>
          {DATE_RANGES.map((dr, i) => (
            <View key={dr.value} style={styles.dateRangeItem}>
              {i > 0 && (
                <Text variant="body" color={colors.fgSecondary}>
                  {' · '}
                </Text>
              )}
              <Pressable
                onPress={() => setDateRange(dr.value)}
                accessibilityRole="tab"
                accessibilityLabel={`Date range ${dr.label}`}
                accessibilityState={{ selected: dateRange === dr.value }}
              >
                <Text
                  variant="body"
                  color={dateRange === dr.value ? colors.coral : colors.fgSecondary}
                >
                  {dr.label}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>

        <Divider />

        {/* ── Stats row ─────────────────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statWrap}>
            <Stat value={totals.opens.toLocaleString()} label="OPENS" />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statWrap}>
            <Stat value={totals.clicks.toLocaleString()} label="CLICKS" coral />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statWrap}>
            <Stat value={clickRate} label="CTR" />
          </View>
        </View>

        {/* ── Computed engagement ───────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statWrap}>
            <Stat
              value={computed.engagementGrade}
              label={`ENGAGEMENT ${computed.engagementScore}/100`}
              coral={computed.engagementGrade === 'HOT'}
            />
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statWrap}>
            <Stat
              value={`${computed.clickTrendPct >= 0 ? '+' : ''}${computed.clickTrendPct}%`}
              label="CLICK TREND"
              coral={computed.clickTrendPct > 0}
            />
          </View>
          {computed.bestWeekdayLabel ? (
            <>
              <View style={styles.statDivider} />
              <View style={styles.statWrap}>
                <Stat value={computed.bestWeekdayLabel.slice(0, 3).toUpperCase()} label="BEST DAY" />
              </View>
            </>
          ) : null}
        </View>

        {/* ── AI Insights ───────────────────────────────────────────────── */}
        <AIInsightsSection />

        <Divider />

        {/* ── Daily trend chart ──────────────────────────────────────────── */}
        {chartSlice.length > 0 && (
          <View style={styles.chartSection}>
            <Text variant="caption" color={colors.fgSecondary} style={styles.chartLabel}>
              DAILY TREND
            </Text>
            <View style={styles.chartWrap}>
              <LineChart
                data={chartData}
                width={SCREEN_WIDTH - spacing.md * 2}
                height={200}
                chartConfig={chartConfig}
                bezier
                withInnerLines={true}
                withOuterLines={false}
                style={styles.chart}
              />
            </View>
          </View>
        )}

        {/* ── Banner performance ────────────────────────────────────────── */}
        {bannerPerformance.length > 0 && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              BANNER PERFORMANCE
            </Text>
            {bannerPerformance.map((banner: BannerPerformance) => (
              <ListItem
                key={banner.id}
                title={banner.prompt}
                subtitle={`${banner.impressions.toLocaleString()} IMPRESSIONS · ${banner.clicks.toLocaleString()} CLICKS`}
                rightText={`${banner.ctr}%`}
                showArrow={false}
              />
            ))}
          </>
        )}

        {/* ── Top links ─────────────────────────────────────────────────── */}
        {topLinks.length > 0 && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              TOP LINKS
            </Text>
            {topLinks.map((link: LinkSummary, i: number) => (
              <ListItem
                key={`${link.url}-${i}`}
                title={link.label ?? link.url}
                subtitle={link.label ? link.url : undefined}
                rightText={String(link.clicks)}
                showArrow={false}
              />
            ))}
          </>
        )}

        {/* ── Geographic breakdown ──────────────────────────────────────── */}
        {geoBreakdown.length > 0 && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              GEOGRAPHIC
            </Text>
            {geoBreakdown.map((item: BreakdownItem) => (
              <ListItem
                key={item.name}
                title={item.name.toUpperCase()}
                rightText={String(item.count)}
                showArrow={false}
              />
            ))}
          </>
        )}

        {/* ── Device breakdown ──────────────────────────────────────────── */}
        {deviceBreakdown.length > 0 && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              DEVICE
            </Text>
            {deviceBreakdown.map((item: BreakdownItem) => (
              <ListItem
                key={item.name}
                title={item.name.toUpperCase()}
                rightText={String(item.count)}
                showArrow={false}
              />
            ))}
          </>
        )}

        {/* ── Email client breakdown ────────────────────────────────────── */}
        {emailClientBreakdown.length > 0 && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
              EMAIL CLIENT
            </Text>
            {emailClientBreakdown.map((item: BreakdownItem) => (
              <ListItem
                key={item.name}
                title={item.name.toUpperCase()}
                rightText={String(item.count)}
                showArrow={false}
              />
            ))}
          </>
        )}

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: spacing.xxl,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },

  // Signature filter
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  filterItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Date range
  dateRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  dateRangeItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
  },
  statWrap: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 40,
    backgroundColor: colors.border,
  },

  // Chart
  chartSection: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  chartLabel: {
    marginBottom: spacing.sm,
  },
  chartWrap: {
    marginLeft: -spacing.xs,
  },
  chart: {
    paddingRight: 0,
  },

  // Sections
  sectionLabel: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },

  bottomPad: {
    height: spacing.xxl,
  },
});
