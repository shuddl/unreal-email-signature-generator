import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { signatureId, days = 30 } = await req.json();
    const daysNum = typeof days === 'number' && days > 0 && days <= 365 ? days : 30;
    const since = new Date();
    since.setDate(since.getDate() - daysNum);
    const sinceISO = since.toISOString();

    // Get user's signature IDs (RLS-scoped)
    let signatureIds: string[];
    if (signatureId) {
      const { data: sig } = await userClient.from('signatures').select('id').eq('id', signatureId).single();
      if (!sig) {
        return new Response(JSON.stringify({ error: 'Signature not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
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
      return new Response(JSON.stringify(emptyResponse), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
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

    return new Response(JSON.stringify({
      totals,
      dailySeries,
      topLinks,
      deviceBreakdown,
      emailClientBreakdown,
      geoBreakdown,
      bannerPerformance,
    }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
