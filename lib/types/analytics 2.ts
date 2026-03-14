export interface AnalyticsTotals {
  opens: number;
  uniqueOpens: number;
  clicks: number;
  uniqueClicks: number;
}

export interface DailySeries {
  day: string;
  opens: number;
  clicks: number;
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

export interface AnalyticsSummary {
  totals: AnalyticsTotals;
  dailySeries: DailySeries[];
  topLinks: LinkSummary[];
  deviceBreakdown: BreakdownItem[];
  emailClientBreakdown: BreakdownItem[];
  geoBreakdown: BreakdownItem[];
  bannerPerformance: BannerPerformance[];
}
