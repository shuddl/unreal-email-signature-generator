import { create } from 'zustand';

import { supabase } from '../supabase';
import type {
  AnalyticsEventType,
  AnalyticsSummary,
  AnalyticsSummarySource,
  BannerPerformance,
  BreakdownItem,
  DailySeriesPoint,
  LinkSummary,
} from '../types/analytics';

type AnyRow = Record<string, unknown>;
type SupabaseClient = typeof supabase;

interface AnalyticsStore {
  summary: AnalyticsSummary | null;
  selectedSignatureId: string | null;
  dateRange: number;
  isLoading: boolean;
  error: string | null;

  loadSummary: () => Promise<void>;
  setSignatureFilter: (id: string | null) => void;
  setDateRange: (days: number) => void;
}

const RAW_EVENT_TABLES = ['analytics_events', 'signature_analytics_events', 'signature_events'];
const RAW_EVENT_TIME_COLUMNS = ['occurred_at', 'created_at', 'inserted_at'];
const DEFAULT_DATE_RANGE = 30;

function toIsoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return toIsoDay(date);
}

function dateRangeForDays(days: number) {
  const safeDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : DEFAULT_DATE_RANGE;
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - safeDays + 1);

  return {
    startDate: toIsoDay(start),
    endDate: toIsoDay(end),
  };
}

function buildEmptySeries(startDate: string, endDate: string) {
  const series = new Map<string, DailySeriesPoint>();
  for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
    series.set(day, {
      day,
      opens: 0,
      uniqueOpens: 0,
      clicks: 0,
      uniqueClicks: 0,
      bannerImpressions: 0,
      dynamicImpressions: 0,
    });
  }
  return series;
}

function numberFrom(value: unknown) {
  const numberValue = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function firstValue(row: AnyRow, keys: string[]) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== '') return row[key];
  }
  return undefined;
}

function firstString(row: AnyRow, keys: string[]) {
  const value = firstValue(row, keys);
  return value === undefined ? undefined : String(value);
}

function firstNumber(row: AnyRow, keys: string[]) {
  return numberFrom(firstValue(row, keys));
}

function safeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function increment(map: Map<string, number>, key: string | undefined, amount = 1) {
  if (!key) return;
  const normalized = key.trim();
  if (!normalized) return;
  map.set(normalized, (map.get(normalized) ?? 0) + amount);
}

function normalizeBreakdown(value: unknown): BreakdownItem[] {
  const parsed = safeJson(value);

  if (Array.isArray(parsed)) {
    return parsed
      .map((raw) => {
        const item = raw as AnyRow;
        return {
          name: String(item.name ?? item.label ?? item.device ?? item.client ?? item.country ?? ''),
          count: numberFrom(item.count ?? item.value ?? item.total),
        };
      })
      .filter((item) => item.name && item.count > 0);
  }

  if (parsed && typeof parsed === 'object') {
    return Object.entries(parsed as Record<string, unknown>)
      .map(([name, count]) => ({ name, count: numberFrom(count) }))
      .filter((item) => item.name && item.count > 0);
  }

  return [];
}

function mergeBreakdown(map: Map<string, number>, value: unknown) {
  for (const item of normalizeBreakdown(value)) {
    increment(map, item.name, item.count);
  }
}

function sortedBreakdown(map: Map<string, number>, limit = 8): BreakdownItem[] {
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function normalizeLinks(value: unknown): LinkSummary[] {
  const parsed = safeJson(value);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((raw) => {
      const item = raw as AnyRow;
      return {
        url: String(item.url ?? item.href ?? item.destination_url ?? ''),
        label:
          item.label === undefined && item.text === undefined
            ? null
            : String(item.label ?? item.text),
        clicks: numberFrom(item.clicks ?? item.count ?? item.total),
      };
    })
    .filter((item) => item.url && item.clicks > 0);
}

function mergeLink(map: Map<string, LinkSummary>, link: LinkSummary) {
  if (!link.url) return;
  const existing = map.get(link.url);
  if (existing) {
    existing.clicks += link.clicks;
    existing.label = existing.label ?? link.label;
  } else {
    map.set(link.url, { ...link });
  }
}

function sortedLinks(map: Map<string, LinkSummary>, limit = 10): LinkSummary[] {
  return [...map.values()]
    .sort((a, b) => b.clicks - a.clicks || a.url.localeCompare(b.url))
    .slice(0, limit);
}

function ctrFor(impressions: number, clicks: number) {
  return impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0;
}

function normalizeBanners(value: unknown): BannerPerformance[] {
  const parsed = safeJson(value);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .map((raw) => {
      const item = raw as AnyRow;
      const impressions = numberFrom(item.impressions ?? item.views ?? item.count);
      const clicks = numberFrom(item.clicks);
      return {
        id: String(item.id ?? item.banner_id ?? ''),
        prompt: String(item.prompt ?? item.name ?? item.title ?? 'Banner'),
        impressions,
        clicks,
        ctr: numberFrom(item.ctr ?? ctrFor(impressions, clicks)),
      };
    })
    .filter((item) => item.id && (item.impressions > 0 || item.clicks > 0));
}

function mergeBanner(map: Map<string, BannerPerformance>, banner: BannerPerformance) {
  if (!banner.id) return;
  const existing = map.get(banner.id);
  if (existing) {
    existing.impressions += banner.impressions;
    existing.clicks += banner.clicks;
    existing.ctr = ctrFor(existing.impressions, existing.clicks);
    existing.prompt = existing.prompt || banner.prompt;
  } else {
    map.set(banner.id, { ...banner });
  }
}

function sortedBanners(map: Map<string, BannerPerformance>, limit = 10) {
  return [...map.values()]
    .map((item) => ({ ...item, ctr: ctrFor(item.impressions, item.clicks) }))
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
    .slice(0, limit);
}

function dayFromRow(row: AnyRow) {
  const day = firstString(row, ['day', 'stat_date', 'date']);
  if (day) return day.slice(0, 10);

  const timestamp = firstString(row, ['occurred_at', 'created_at', 'inserted_at', 'timestamp']);
  if (!timestamp) return undefined;
  return new Date(timestamp).toISOString().slice(0, 10);
}

function eventTypeFromRow(row: AnyRow): AnalyticsEventType {
  const raw = String(firstValue(row, ['event_type', 'type', 'name', 'event']) ?? '').toLowerCase();

  if (raw.includes('banner') && raw.includes('impression')) return 'banner_impression';
  if (raw.includes('dynamic') && raw.includes('impression')) return 'dynamic_impression';
  if (raw.includes('click')) return 'click';
  if (raw.includes('open') || raw.includes('pixel') || raw.includes('impression')) return 'open';

  return 'unknown';
}

function uniqueKeyFor(row: AnyRow) {
  return (
    firstString(row, [
      'recipient_hash',
      'visitor_hash',
      'viewer_hash',
      'session_id',
      'anonymous_id',
      'ip_hash',
      'id',
    ]) ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}

function emptyTotals() {
  return {
    opens: 0,
    uniqueOpens: 0,
    clicks: 0,
    uniqueClicks: 0,
    bannerImpressions: 0,
    dynamicImpressions: 0,
  };
}

function buildSummaryFromDailyStats(
  rows: AnyRow[],
  startDate: string,
  endDate: string,
  source: AnalyticsSummarySource = 'daily_signature_stats',
  note?: string
): AnalyticsSummary {
  const seriesByDay = buildEmptySeries(startDate, endDate);
  const deviceMap = new Map<string, number>();
  const emailClientMap = new Map<string, number>();
  const geoMap = new Map<string, number>();
  const linkMap = new Map<string, LinkSummary>();
  const bannerMap = new Map<string, BannerPerformance>();
  let lastComputedAt: string | null = null;

  for (const row of rows) {
    const day = dayFromRow(row);
    if (!day || !seriesByDay.has(day)) continue;

    const point = seriesByDay.get(day)!;
    point.opens += firstNumber(row, ['opens', 'open_count', 'total_opens']);
    point.uniqueOpens += firstNumber(row, ['unique_opens', 'unique_open_count']);
    point.clicks += firstNumber(row, ['clicks', 'click_count', 'total_clicks']);
    point.uniqueClicks += firstNumber(row, ['unique_clicks', 'unique_click_count']);
    point.bannerImpressions += firstNumber(row, ['banner_impressions', 'banner_impression_count']);
    point.dynamicImpressions += firstNumber(row, [
      'dynamic_impressions',
      'dynamic_impression_count',
    ]);

    mergeBreakdown(deviceMap, row.device_breakdown ?? row.device_counts);
    mergeBreakdown(emailClientMap, row.email_client_breakdown ?? row.email_client_counts);
    mergeBreakdown(geoMap, row.geo_breakdown ?? row.geo_counts ?? row.country_breakdown);

    for (const link of normalizeLinks(row.top_links ?? row.link_breakdown)) {
      mergeLink(linkMap, link);
    }

    for (const banner of normalizeBanners(row.banner_performance ?? row.banner_breakdown)) {
      mergeBanner(bannerMap, banner);
    }

    const recomputedAt = firstString(row, ['recomputed_at', 'computed_at', 'updated_at']);
    if (recomputedAt && (!lastComputedAt || recomputedAt > lastComputedAt)) {
      lastComputedAt = recomputedAt;
    }
  }

  const dailySeries = [...seriesByDay.values()];
  const totals = dailySeries.reduce(
    (acc, day) => ({
      opens: acc.opens + day.opens,
      uniqueOpens: acc.uniqueOpens + day.uniqueOpens,
      clicks: acc.clicks + day.clicks,
      uniqueClicks: acc.uniqueClicks + day.uniqueClicks,
      bannerImpressions: acc.bannerImpressions + day.bannerImpressions,
      dynamicImpressions: acc.dynamicImpressions + day.dynamicImpressions,
    }),
    emptyTotals()
  );

  return {
    totals,
    dailySeries,
    topLinks: sortedLinks(linkMap),
    deviceBreakdown: sortedBreakdown(deviceMap),
    emailClientBreakdown: sortedBreakdown(emailClientMap),
    geoBreakdown: sortedBreakdown(geoMap),
    bannerPerformance: sortedBanners(bannerMap),
    reconciliation: {
      source,
      rangeStart: startDate,
      rangeEnd: endDate,
      aggregateRows: source === 'daily_signature_stats' ? rows.length : 0,
      lastComputedAt,
      note,
    },
  };
}

function buildSummaryFromRawEvents(
  rows: AnyRow[],
  startDate: string,
  endDate: string,
  note?: string
): AnalyticsSummary {
  const seriesByDay = buildEmptySeries(startDate, endDate);
  const dailyOpenKeys = new Map<string, Set<string>>();
  const dailyClickKeys = new Map<string, Set<string>>();
  const deviceMap = new Map<string, number>();
  const emailClientMap = new Map<string, number>();
  const geoMap = new Map<string, number>();
  const linkMap = new Map<string, LinkSummary>();
  const bannerMap = new Map<string, BannerPerformance>();

  for (const row of rows) {
    const day = dayFromRow(row);
    if (!day || !seriesByDay.has(day)) continue;

    const point = seriesByDay.get(day)!;
    const eventType = eventTypeFromRow(row);
    const uniqueKey = uniqueKeyFor(row);

    if (eventType === 'open') {
      point.opens += 1;
      if (!dailyOpenKeys.has(day)) dailyOpenKeys.set(day, new Set());
      dailyOpenKeys.get(day)!.add(uniqueKey);
    }

    if (eventType === 'click') {
      point.clicks += 1;
      if (!dailyClickKeys.has(day)) dailyClickKeys.set(day, new Set());
      dailyClickKeys.get(day)!.add(uniqueKey);

      const url = firstString(row, ['url', 'link_url', 'destination_url', 'href']);
      if (url) {
        mergeLink(linkMap, {
          url,
          label: firstString(row, ['label', 'link_label', 'text']) ?? null,
          clicks: 1,
        });
      }
    }

    if (eventType === 'banner_impression') {
      point.bannerImpressions += 1;
    }

    if (eventType === 'dynamic_impression') {
      point.dynamicImpressions += 1;
    }

    if (eventType === 'open' || eventType === 'click') {
      increment(deviceMap, firstString(row, ['device', 'device_type', 'device_family']));
      increment(emailClientMap, firstString(row, ['email_client', 'client', 'mail_client']));
      increment(geoMap, firstString(row, ['country', 'country_code', 'geo_country']));
    }

    const bannerId = firstString(row, ['banner_id', 'dynamic_banner_id']);
    if (bannerId) {
      mergeBanner(bannerMap, {
        id: bannerId,
        prompt: firstString(row, ['banner_prompt', 'prompt', 'banner_name']) ?? 'Banner',
        impressions: eventType === 'banner_impression' ? 1 : 0,
        clicks: eventType === 'click' ? 1 : 0,
        ctr: 0,
      });
    }
  }

  for (const [day, keys] of dailyOpenKeys.entries()) {
    seriesByDay.get(day)!.uniqueOpens = keys.size;
  }

  for (const [day, keys] of dailyClickKeys.entries()) {
    seriesByDay.get(day)!.uniqueClicks = keys.size;
  }

  const dailySeries = [...seriesByDay.values()];
  const totals = dailySeries.reduce(
    (acc, day) => ({
      opens: acc.opens + day.opens,
      uniqueOpens: acc.uniqueOpens + day.uniqueOpens,
      clicks: acc.clicks + day.clicks,
      uniqueClicks: acc.uniqueClicks + day.uniqueClicks,
      bannerImpressions: acc.bannerImpressions + day.bannerImpressions,
      dynamicImpressions: acc.dynamicImpressions + day.dynamicImpressions,
    }),
    emptyTotals()
  );

  return {
    totals,
    dailySeries,
    topLinks: sortedLinks(linkMap),
    deviceBreakdown: sortedBreakdown(deviceMap),
    emailClientBreakdown: sortedBreakdown(emailClientMap),
    geoBreakdown: sortedBreakdown(geoMap),
    bannerPerformance: sortedBanners(bannerMap),
    reconciliation: {
      source: 'raw_events',
      rangeStart: startDate,
      rangeEnd: endDate,
      aggregateRows: 0,
      rawEventRows: rows.length,
      note,
    },
  };
}

async function invokeDailyAggregation(
  client: SupabaseClient,
  startDate: string,
  endDate: string,
  signatureId: string | null
) {
  const { data, error } = await client.functions.invoke('compute-daily-agg', {
    body: {
      start_date: startDate,
      end_date: endDate,
      signature_id: signatureId,
    },
  });

  if (error) return error.message;
  if (data && typeof data === 'object' && 'ok' in data && data.ok === false && 'error' in data) {
    return String(data.error);
  }
  return null;
}

async function readDailyStats(
  client: SupabaseClient,
  startDate: string,
  endDate: string,
  signatureId: string | null
) {
  let query = (client.from as unknown as (table: string) => any)('daily_signature_stats')
    .select('*')
    .gte('day', startDate)
    .lte('day', endDate)
    .order('day', { ascending: true });

  if (signatureId) query = query.eq('signature_id', signatureId);

  const { data, error } = await query;
  if (error) throw new Error(error.message ?? 'Daily aggregate read failed.');
  return (data ?? []) as AnyRow[];
}

async function readRawEvents(
  client: SupabaseClient,
  startDate: string,
  endDate: string,
  signatureId: string | null
) {
  let lastError: unknown = null;
  const endExclusive = addDays(endDate, 1);

  for (const table of RAW_EVENT_TABLES) {
    for (const timeColumn of RAW_EVENT_TIME_COLUMNS) {
      let query = (client.from as unknown as (table: string) => any)(table)
        .select('*')
        .gte(timeColumn, `${startDate}T00:00:00.000Z`)
        .lt(timeColumn, `${endExclusive}T00:00:00.000Z`)
        .order(timeColumn, { ascending: true })
        .limit(10000);

      if (signatureId) query = query.eq('signature_id', signatureId);

      const { data, error } = await query;
      if (!error) return (data ?? []) as AnyRow[];
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(errorMessage(lastError) || 'Raw analytics events are unavailable.');
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message);
  }
  return 'Analytics failed to load.';
}

export const useAnalyticsStore = create<AnalyticsStore>((set, get) => ({
  summary: null,
  selectedSignatureId: null,
  dateRange: DEFAULT_DATE_RANGE,
  isLoading: false,
  error: null,

  loadSummary: async () => {
    set({ isLoading: true, error: null });

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      set({ isLoading: false, error: 'Not authenticated', summary: null });
      return;
    }

    const { selectedSignatureId, dateRange } = get();
    const { startDate, endDate } = dateRangeForDays(dateRange);

    const aggregationIssue = await invokeDailyAggregation(
      supabase,
      startDate,
      endDate,
      selectedSignatureId
    ).catch((error) => errorMessage(error));

    try {
      const dailyRows = await readDailyStats(supabase, startDate, endDate, selectedSignatureId);
      const aggregateSummary = buildSummaryFromDailyStats(
        dailyRows,
        startDate,
        endDate,
        'daily_signature_stats',
        aggregationIssue
          ? `Daily aggregation invoke failed; showing latest stored aggregate. ${aggregationIssue}`
          : undefined
      );

      if (dailyRows.length > 0 || !aggregationIssue) {
        set({ summary: aggregateSummary, isLoading: false, error: null });
        return;
      }
    } catch (aggregateError) {
      try {
        const rawRows = await readRawEvents(supabase, startDate, endDate, selectedSignatureId);
        set({
          summary: buildSummaryFromRawEvents(
            rawRows,
            startDate,
            endDate,
            `Daily aggregate read failed; reconciled from raw events. ${errorMessage(
              aggregateError
            )}`
          ),
          isLoading: false,
          error: null,
        });
      } catch (rawError) {
        set({
          isLoading: false,
          error: `${errorMessage(aggregateError)} Raw event fallback also failed: ${errorMessage(
            rawError
          )}`,
          summary: null,
        });
      }
      return;
    }

    try {
      const rawRows = await readRawEvents(supabase, startDate, endDate, selectedSignatureId);
      set({
        summary: buildSummaryFromRawEvents(
          rawRows,
          startDate,
          endDate,
          `Daily aggregation invoke failed; reconciled from raw events. ${aggregationIssue}`
        ),
        isLoading: false,
        error: null,
      });
    } catch (error) {
      set({ isLoading: false, error: errorMessage(error), summary: null });
    }
  },

  setSignatureFilter: (id: string | null) => {
    set({ selectedSignatureId: id });
  },

  setDateRange: (days: number) => {
    set({ dateRange: days });
  },
}));
