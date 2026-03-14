import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { parseAnalyticsSummaryRequest } from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const {
      SUPABASE_URL: supabaseUrl,
      SUPABASE_ANON_KEY: supabaseAnonKey,
      SUPABASE_SERVICE_ROLE_KEY: supabaseServiceKey,
    } = getRequiredEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const parsedBody = parseAnalyticsSummaryRequest(await req.json().catch(() => null));
    if ('error' in parsedBody) {
      return json({ error: parsedBody.error, code: parsedBody.code }, parsedBody.status);
    }

    const { signatureId, days } = parsedBody;
    const daysNum = days;
    const since = new Date();
    since.setDate(since.getDate() - daysNum);
    const sinceISO = since.toISOString();

    // Get user's signature IDs (RLS-scoped)
    let signatureIds: string[];
    if (signatureId) {
      const { data: sig } = await userClient.from('signatures').select('id').eq('id', signatureId).single();
      if (!sig) {
        return json({ error: 'Signature not found', code: 'SIGNATURE_NOT_FOUND' }, 404);
      }
      signatureIds = [signatureId];
    } else {
      const { data: sigs } = await userClient.from('signatures').select('id');
      signatureIds = (sigs ?? []).map((s: { id: string }) => s.id);
    }

    const emptyResponse = {
      totals: { opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 },
      dailySeries: [],
      topLinks: [],
      deviceBreakdown: [],
      emailClientBreakdown: [],
      geoBreakdown: [],
      bannerPerformance: [],
    };

    if (signatureIds.length === 0) {
      return json(emptyResponse);
    }

    // Service-role client to query analytics_events (inserted by workers via service role)
    const db = createClient(supabaseUrl, supabaseServiceKey);

    const { data: events } = await db
      .from('analytics_events')
      .select('event_type, device_type, email_client, country, created_at, recipient_hash')
      .in('signature_id', signatureIds)
      .gte('created_at', sinceISO)
      .order('created_at', { ascending: true });

    const totals = { opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 };
    const dayMap = new Map<string, { opens: number; clicks: number }>();
    const deviceMap = new Map<string, number>();
    const clientMap = new Map<string, number>();
    const geoMap = new Map<string, number>();
    const uniqueOpenHashes = new Set<string>();
    const uniqueClickHashes = new Set<string>();

    if (events) {
      for (const event of events) {
        if (event.event_type === 'open') {
          totals.opens++;
          if (event.recipient_hash) uniqueOpenHashes.add(event.recipient_hash);
        }
        if (event.event_type === 'click') {
          totals.clicks++;
          if (event.recipient_hash) uniqueClickHashes.add(event.recipient_hash);
        }

        const day = event.created_at.slice(0, 10);
        const entry = dayMap.get(day) ?? { opens: 0, clicks: 0 };
        if (event.event_type === 'open') entry.opens++;
        if (event.event_type === 'click') entry.clicks++;
        dayMap.set(day, entry);

        const device = event.device_type ?? 'unknown';
        deviceMap.set(device, (deviceMap.get(device) ?? 0) + 1);

        const client = event.email_client ?? 'Unknown';
        clientMap.set(client, (clientMap.get(client) ?? 0) + 1);

        const country = event.country ?? 'Unknown';
        geoMap.set(country, (geoMap.get(country) ?? 0) + 1);
      }

      totals.uniqueOpens = uniqueOpenHashes.size;
      totals.uniqueClicks = uniqueClickHashes.size;
    }

    const dailySeries = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, counts]) => ({ day, ...counts }));

    const deviceBreakdown = Array.from(deviceMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([name, count]) => ({ name, count }));

    const emailClientBreakdown = Array.from(clientMap.entries())
      .sort(([, a], [, b]) => b - a)
      .map(([name, count]) => ({ name, count }));

    const geoBreakdown = Array.from(geoMap.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .map(([name, count]) => ({ name, count }));

    // Banner performance via user-scoped client (RLS)
    const { data: banners } = await userClient
      .from('banners')
      .select('id, prompt, impressions, clicks')
      .in('signature_id', signatureIds)
      .order('impressions', { ascending: false })
      .limit(10);

    const bannerPerformance = (banners ?? []).map((b: { id: string; prompt: string; impressions: number; clicks: number }) => ({
      id: b.id,
      prompt: b.prompt,
      impressions: b.impressions,
      clicks: b.clicks,
      ctr: b.impressions > 0 ? Math.round((b.clicks / b.impressions) * 10000) / 100 : 0,
    }));

    // Top links via user-scoped client (RLS)
    const { data: links } = await userClient
      .from('tracked_links')
      .select('destination_url, label, clicks')
      .in('signature_id', signatureIds)
      .order('clicks', { ascending: false })
      .limit(10);

    const topLinks = (links ?? []).map((l: { destination_url: string; label: string | null; clicks: number }) => ({
      url: l.destination_url,
      label: l.label,
      clicks: l.clicks,
    }));

    return json({
      totals,
      dailySeries,
      topLinks,
      deviceBreakdown,
      emailClientBreakdown,
      geoBreakdown,
      bannerPerformance,
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: error.keys }, 500);
    }
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
