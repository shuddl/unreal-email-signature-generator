export type AnalyticsSummarySource = 'daily_signature_stats' | 'raw_events' | 'empty';

export type AnalyticsEventType =
  | 'open'
  | 'click'
  | 'banner_impression'
  | 'dynamic_impression'
  | 'unknown';

export interface AnalyticsTotals {
  opens: number;
  uniqueOpens: number;
  clicks: number;
  uniqueClicks: number;
  bannerImpressions?: number;
  dynamicImpressions?: number;
}

export interface DailySeries {
  day: string;
  opens: number;
  clicks: number;
  uniqueOpens?: number;
  uniqueClicks?: number;
  bannerImpressions?: number;
  dynamicImpressions?: number;
}

export interface DailySeriesPoint extends DailySeries {
  uniqueOpens: number;
  uniqueClicks: number;
  bannerImpressions: number;
  dynamicImpressions: number;
}

export interface LinkSummary {
  url: string;
  label: string | null;
  clicks: number;
}

export interface BreakdownItem {
  name: string;
  count: number;
}

export interface BannerPerformance {
  id: string;
  prompt: string;
  impressions: number;
  clicks: number;
  ctr: number;
}

export interface AnalyticsReconciliation {
  source: AnalyticsSummarySource;
  rangeStart: string;
  rangeEnd: string;
  aggregateRows: number;
  rawEventRows?: number;
  lastComputedAt?: string | null;
  note?: string;
}

export interface AnalyticsSummary {
  totals: AnalyticsTotals;
  dailySeries: DailySeries[];
  topLinks: LinkSummary[];
  deviceBreakdown: BreakdownItem[];
  emailClientBreakdown: BreakdownItem[];
  geoBreakdown: BreakdownItem[];
  bannerPerformance: BannerPerformance[];
  reconciliation?: AnalyticsReconciliation;
}
