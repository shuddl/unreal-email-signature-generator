import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

type AnyRow = Record<string, any>;
type AnalyticsEventType = 'open' | 'click' | 'banner_impression' | 'dynamic_impression' | 'unknown';

type ParsedRequest = {
  startDate: string;
  endDate: string;
  signatureId: string | null;
};

type AggregateScope = {
  mode: 'cron' | 'user';
  signatureIds: string[] | null;
  userId: string | null;
};

type Group = {
  day: string;
  signatureId: string;
  userId: string | null;
  orgId: string | null;
  opens: number;
  clicks: number;
  bannerImpressions: number;
  dynamicImpressions: number;
  rawEventCount: number;
  uniqueOpenKeys: Set<string>;
  uniqueClickKeys: Set<string>;
  devices: Map<string, number>;
  emailClients: Map<string, number>;
  geos: Map<string, number>;
  links: Map<string, { url: string; label: string | null; clicks: number }>;
  banners: Map<string, { id: string; prompt: string; impressions: number; clicks: number }>;
};

class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-compute-daily-agg-secret',
};

const RAW_EVENT_TABLES = ['analytics_events', 'signature_analytics_events', 'signature_events'];
const RAW_EVENT_TIME_COLUMNS = ['occurred_at', 'created_at', 'inserted_at'];
const PAGE_SIZE = 1000;
const MAX_RANGE_DAYS = 120;

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

function toIsoDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return toIsoDay(date);
}

function rangeDefaults() {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const day = toIsoDay(yesterday);

  return {
    startDate: day,
    endDate: day,
  };
}

function countDays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00.000Z`).getTime();
  const end = new Date(`${endDate}T00:00:00.000Z`).getTime();
  return Math.floor((end - start) / 86400000) + 1;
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

function increment(map: Map<string, number>, key: string | undefined, amount = 1) {
  if (!key) return;
  const normalized = key.trim();
  if (!normalized) return;
  map.set(normalized, (map.get(normalized) ?? 0) + amount);
}

function eventTypeFromRow(row: AnyRow): AnalyticsEventType {
  const raw = String(firstValue(row, ['event_type', 'type', 'name', 'event']) ?? '').toLowerCase();

  if (raw.includes('banner') && raw.includes('impression')) return 'banner_impression';
  if (raw.includes('dynamic') && raw.includes('impression')) return 'dynamic_impression';
  if (raw.includes('click')) return 'click';
  if (raw.includes('open') || raw.includes('pixel') || raw.includes('impression')) return 'open';

  return 'unknown';
}

function dayFromRow(row: AnyRow) {
  const timestamp = firstString(row, ['occurred_at', 'created_at', 'inserted_at', 'timestamp']);
  if (!timestamp) return undefined;
  return new Date(timestamp).toISOString().slice(0, 10);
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
    ]) ?? crypto.randomUUID()
  );
}

function getOrCreateGroup(groups: Map<string, Group>, day: string, signatureId: string) {
  const key = `${day}:${signatureId}`;
  const existing = groups.get(key);
  if (existing) return existing;

  const group: Group = {
    day,
    signatureId,
    userId: null,
    orgId: null,
    opens: 0,
    clicks: 0,
    bannerImpressions: 0,
    dynamicImpressions: 0,
    rawEventCount: 0,
    uniqueOpenKeys: new Set(),
    uniqueClickKeys: new Set(),
    devices: new Map(),
    emailClients: new Map(),
    geos: new Map(),
    links: new Map(),
    banners: new Map(),
  };
  groups.set(key, group);
  return group;
}

function sortedBreakdown(map: Map<string, number>, limit = 20) {
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function sortedLinks(map: Group['links'], limit = 20) {
  return [...map.values()]
    .sort((a, b) => b.clicks - a.clicks || a.url.localeCompare(b.url))
    .slice(0, limit);
}

function ctrFor(impressions: number, clicks: number) {
  return impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0;
}

function sortedBanners(map: Group['banners'], limit = 20) {
  return [...map.values()]
    .map((banner) => ({ ...banner, ctr: ctrFor(banner.impressions, banner.clicks) }))
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
    .slice(0, limit);
}

async function parseRequest(req: Request): Promise<ParsedRequest> {
  const defaults = rangeDefaults();
  let body: AnyRow = {};

  if (req.headers.get('content-type')?.includes('application/json')) {
    body = (await req.json().catch(() => {
      throw new HttpError('Invalid request body.', 400, 'INVALID_BODY');
    })) as AnyRow;
  }

  const startDate = String(body.start_date ?? body.startDate ?? defaults.startDate).slice(0, 10);
  const endDate = String(body.end_date ?? body.endDate ?? defaults.endDate).slice(0, 10);
  const signatureId = body.signature_id ?? body.signatureId ?? null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    throw new HttpError('start_date and end_date must use YYYY-MM-DD.', 400, 'INVALID_DATE_RANGE');
  }

  if (startDate > endDate) {
    throw new HttpError('start_date must be before or equal to end_date.', 400, 'INVALID_DATE_RANGE');
  }

  if (countDays(startDate, endDate) > MAX_RANGE_DAYS) {
    throw new HttpError(`Date range must be ${MAX_RANGE_DAYS} days or less.`, 400, 'INVALID_DATE_RANGE');
  }

  return {
    startDate,
    endDate,
    signatureId: signatureId ? String(signatureId) : null,
  };
}

function createSupabaseClients(supabaseUrl: string, anonKey: string, serviceKey: string) {
  return {
    serviceDb: createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    userClientFor(authHeader: string) {
      return createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    },
  };
}

async function visibleSignatureIds(userClient: SupabaseClient, signatureId: string | null) {
  let query = userClient.from('signatures').select('id');
  if (signatureId) query = query.eq('id', signatureId);

  const { data, error } = await query;
  if (error) throw new HttpError('Unable to resolve signature scope.', 500, 'SIGNATURE_SCOPE_FAILED');

  const ids = ((data ?? []) as AnyRow[]).map((row) => String(row.id)).filter(Boolean);
  if (signatureId && ids.length === 0) {
    throw new HttpError('Signature not found.', 404, 'SIGNATURE_NOT_FOUND');
  }

  return ids;
}

async function resolveScope(
  req: Request,
  parsed: ParsedRequest,
  userClientFor: (authHeader: string) => SupabaseClient,
): Promise<AggregateScope> {
  const expectedSecret = Deno.env.get('COMPUTE_DAILY_AGG_SECRET');
  const providedSecret = req.headers.get('x-compute-daily-agg-secret');

  if (expectedSecret && providedSecret === expectedSecret) {
    return {
      mode: 'cron',
      signatureIds: parsed.signatureId ? [parsed.signatureId] : null,
      userId: null,
    };
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    throw new HttpError('Unauthorized.', 401, 'UNAUTHORIZED');
  }

  const userClient = userClientFor(authHeader);
  const {
    data: { user },
    error,
  } = await userClient.auth.getUser();

  if (error || !user) {
    throw new HttpError('Unauthorized.', 401, 'UNAUTHORIZED');
  }

  return {
    mode: 'user',
    signatureIds: await visibleSignatureIds(userClient, parsed.signatureId),
    userId: user.id,
  };
}

async function readRawEvents(
  supabase: SupabaseClient,
  startDate: string,
  endDate: string,
  signatureIds: string[] | null,
) {
  if (signatureIds && signatureIds.length === 0) {
    return { rows: [] as AnyRow[], table: null as string | null, timeColumn: null as string | null };
  }

  const endExclusive = addDays(endDate, 1);
  let lastError: unknown = null;

  for (const table of RAW_EVENT_TABLES) {
    for (const timeColumn of RAW_EVENT_TIME_COLUMNS) {
      const rows: AnyRow[] = [];
      let page = 0;

      for (;;) {
        let query = supabase
          .from(table)
          .select('*')
          .gte(timeColumn, `${startDate}T00:00:00.000Z`)
          .lt(timeColumn, `${endExclusive}T00:00:00.000Z`)
          .order(timeColumn, { ascending: true })
          .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

        if (signatureIds && signatureIds.length === 1) {
          query = query.eq('signature_id', signatureIds[0]);
        } else if (signatureIds && signatureIds.length > 1) {
          query = query.in('signature_id', signatureIds);
        }

        const { data, error } = await query;
        if (error) {
          lastError = error;
          break;
        }

        rows.push(...((data ?? []) as AnyRow[]));
        if (!data || data.length < PAGE_SIZE) {
          return { rows, table, timeColumn };
        }

        page += 1;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('No raw analytics event table is readable.');
}

async function signatureOwners(supabase: SupabaseClient, signatureIds: string[]) {
  const owners = new Map<string, { userId: string | null; orgId: string | null }>();
  if (signatureIds.length === 0) return owners;

  const { data, error } = await supabase
    .from('signatures')
    .select('id,user_id,org_id')
    .in('id', signatureIds);

  if (error || !data) return owners;

  for (const row of data as AnyRow[]) {
    owners.set(String(row.id), {
      userId: row.user_id ? String(row.user_id) : null,
      orgId: row.org_id ? String(row.org_id) : null,
    });
  }

  return owners;
}

function applyEventToGroup(group: Group, row: AnyRow) {
  const eventType = eventTypeFromRow(row);
  const uniqueKey = uniqueKeyFor(row);
  group.rawEventCount += 1;

  if (eventType === 'open') {
    group.opens += 1;
    group.uniqueOpenKeys.add(uniqueKey);
  }

  if (eventType === 'click') {
    group.clicks += 1;
    group.uniqueClickKeys.add(uniqueKey);

    const url = firstString(row, ['url', 'link_url', 'destination_url', 'href', 'target_url']);
    if (url) {
      const existing = group.links.get(url);
      if (existing) {
        existing.clicks += 1;
      } else {
        group.links.set(url, {
          url,
          label: firstString(row, ['label', 'link_label', 'text']) ?? null,
          clicks: 1,
        });
      }
    }
  }

  if (eventType === 'banner_impression') group.bannerImpressions += 1;
  if (eventType === 'dynamic_impression') group.dynamicImpressions += 1;

  if (eventType === 'open' || eventType === 'click') {
    increment(group.devices, firstString(row, ['device', 'device_type', 'device_family']));
    increment(group.emailClients, firstString(row, ['email_client', 'client', 'mail_client']));
    increment(group.geos, firstString(row, ['country', 'country_code', 'geo_country']));
  }

  const bannerId = firstString(row, ['banner_id', 'dynamic_banner_id']);
  if (bannerId) {
    const existing = group.banners.get(bannerId);
    const prompt = firstString(row, ['banner_prompt', 'prompt', 'banner_name']) ?? 'Banner';
    if (existing) {
      existing.impressions += eventType === 'banner_impression' ? 1 : 0;
      existing.clicks += eventType === 'click' ? 1 : 0;
    } else {
      group.banners.set(bannerId, {
        id: bannerId,
        prompt,
        impressions: eventType === 'banner_impression' ? 1 : 0,
        clicks: eventType === 'click' ? 1 : 0,
      });
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ ok: false, error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const {
      SUPABASE_URL: supabaseUrl,
      SUPABASE_ANON_KEY: supabaseAnonKey,
      SUPABASE_SERVICE_ROLE_KEY: supabaseServiceKey,
    } = getRequiredEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const);

    const parsed = await parseRequest(req);
    const { serviceDb, userClientFor } = createSupabaseClients(
      supabaseUrl,
      supabaseAnonKey,
      supabaseServiceKey,
    );
    const scope = await resolveScope(req, parsed, userClientFor);
    const { rows, table, timeColumn } = await readRawEvents(
      serviceDb,
      parsed.startDate,
      parsed.endDate,
      scope.signatureIds,
    );

    const groups = new Map<string, Group>();
    for (const row of rows) {
      const day = dayFromRow(row);
      const rowSignatureId = firstString(row, ['signature_id', 'sig_id']);
      if (!day || !rowSignatureId) continue;

      const group = getOrCreateGroup(groups, day, rowSignatureId);
      group.userId = firstString(row, ['user_id', 'owner_id']) ?? group.userId;
      group.orgId = firstString(row, ['org_id', 'organization_id']) ?? group.orgId;
      applyEventToGroup(group, row);
    }

    const owners = await signatureOwners(
      serviceDb,
      [...new Set([...groups.values()].map((group) => group.signatureId))],
    );
    const recomputedAt = new Date().toISOString();
    const payload = [...groups.values()].map((group) => {
      const owner = owners.get(group.signatureId);
      return {
        day: group.day,
        signature_id: group.signatureId,
        user_id: group.userId ?? owner?.userId ?? scope.userId,
        org_id: group.orgId ?? owner?.orgId ?? null,
        opens: group.opens,
        unique_opens: group.uniqueOpenKeys.size,
        clicks: group.clicks,
        unique_clicks: group.uniqueClickKeys.size,
        banner_impressions: group.bannerImpressions,
        dynamic_impressions: group.dynamicImpressions,
        top_links: sortedLinks(group.links),
        device_breakdown: sortedBreakdown(group.devices),
        email_client_breakdown: sortedBreakdown(group.emailClients),
        geo_breakdown: sortedBreakdown(group.geos),
        banner_performance: sortedBanners(group.banners),
        raw_event_count: group.rawEventCount,
        recomputed_at: recomputedAt,
      };
    });

    if (payload.length > 0) {
      const { error } = await serviceDb
        .from('daily_signature_stats')
        .upsert(payload, { onConflict: 'day,signature_id' });

      if (error) throw error;
    }

    return json({
      ok: true,
      mode: scope.mode,
      range: { start_date: parsed.startDate, end_date: parsed.endDate },
      source: { table, time_column: timeColumn },
      raw_event_rows: rows.length,
      aggregate_rows_upserted: payload.length,
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json(
        { ok: false, error: 'Server configuration error.', code: 'MISSING_ENV', missing: error.keys },
        500,
      );
    }

    if (error instanceof HttpError) {
      return json({ ok: false, error: error.message, code: error.code }, error.status);
    }

    return json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Internal error.',
        code: 'INTERNAL_ERROR',
      },
      500,
    );
  }
});
