import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  parseAiInsights,
  parseInsightsPeriod,
  type InsightRecord,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

// Generates proactive analytics insights using Claude Haiku.
//
// Assumptions:
// - ANTHROPIC_API_KEY is configured as a Supabase secret.
// - The analytics_events and banners tables are available via the service role client.
// - Insights are generated in-memory and returned to the client; no DB persistence needed.
// - A 20% open rate and 2% banner CTR are used as industry benchmarks.
// - "Outlook-heavy" is defined as Outlook comprising > 40% of email clients.
// - "Geo-concentrated" is defined as a single country > 80% of all opens.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

interface AnalyticsDataSummary {
  totalOpens: number;
  uniqueOpens: number;
  totalClicks: number;
  uniqueClicks: number;
  dailySeries: Array<{ day: string; opens: number; clicks: number }>;
  deviceBreakdown: Array<{ name: string; count: number }>;
  emailClientBreakdown: Array<{ name: string; count: number }>;
  geoBreakdown: Array<{ name: string; count: number }>;
  bannerPerformance: Array<{ id: string; prompt: string; impressions: number; clicks: number; ctr: number }>;
}

interface AnthropicApiResponse {
  content: Array<{ type: string; text?: string }>;
  usage?: { input_tokens: number; output_tokens: number };
}

// ─── Data fetching ────────────────────────────────────────────────────────────

async function fetchAnalyticsData(
  db: ReturnType<typeof createClient>,
  userId: string,
  days: number
): Promise<AnalyticsDataSummary> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  // Query analytics events for the period
  const { data: events } = await db
    .from('analytics_events')
    .select('event_type, created_at, device_type, email_client, country, signature_id')
    .eq('user_id', userId)
    .gte('created_at', since);

  const eventsArr = events ?? [];

  const opens = eventsArr.filter((e: any) => e.event_type === 'open');
  const clicks = eventsArr.filter((e: any) => e.event_type === 'click');

  // Build daily series
  const dayMap = new Map<string, { opens: number; clicks: number }>();
  for (const e of eventsArr) {
    const day = (e.created_at as string).slice(0, 10);
    const cur = dayMap.get(day) ?? { opens: 0, clicks: 0 };
    if (e.event_type === 'open') cur.opens++;
    if (e.event_type === 'click') cur.clicks++;
    dayMap.set(day, cur);
  }
  const dailySeries = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, v]) => ({ day, ...v }));

  // Device breakdown
  const deviceMap = new Map<string, number>();
  for (const e of opens) {
    const dev = (e.device_type as string) || 'Unknown';
    deviceMap.set(dev, (deviceMap.get(dev) ?? 0) + 1);
  }
  const deviceBreakdown = Array.from(deviceMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Email client breakdown
  const clientMap = new Map<string, number>();
  for (const e of opens) {
    const client = (e.email_client as string) || 'Unknown';
    clientMap.set(client, (clientMap.get(client) ?? 0) + 1);
  }
  const emailClientBreakdown = Array.from(clientMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Geo breakdown
  const geoMap = new Map<string, number>();
  for (const e of opens) {
    const country = (e.country as string) || 'Unknown';
    geoMap.set(country, (geoMap.get(country) ?? 0) + 1);
  }
  const geoBreakdown = Array.from(geoMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  // Banner performance
  const { data: banners } = await db
    .from('banners')
    .select('id, prompt, impressions, clicks')
    .eq('user_id', userId)
    .eq('status', 'active');

  const bannerPerformance = (banners ?? []).map((b: any) => ({
    id: b.id,
    prompt: (b.prompt as string).slice(0, 60),
    impressions: b.impressions as number,
    clicks: b.clicks as number,
    ctr: b.impressions > 0 ? Math.round(((b.clicks as number) / (b.impressions as number)) * 1000) / 10 : 0,
  }));

  return {
    totalOpens: opens.length,
    uniqueOpens: new Set(opens.map((e: any) => e.signature_id)).size,
    totalClicks: clicks.length,
    uniqueClicks: new Set(clicks.map((e: any) => e.signature_id)).size,
    dailySeries,
    deviceBreakdown,
    emailClientBreakdown,
    geoBreakdown,
    bannerPerformance,
  };
}

// ─── Prompt builder ───────────────────────────────────────────────────────────

function buildInsightsPrompt(data: AnalyticsDataSummary, days: number): string {
  const totalEvents = data.totalOpens + data.totalClicks;
  const openRate =
    totalEvents > 0 ? Math.round((data.totalOpens / totalEvents) * 100) : 0;

  // Compute click trend slope (positive/negative/flat)
  const series = data.dailySeries.map((d) => d.clicks);
  let trendLabel = 'flat';
  if (series.length >= 4) {
    const mid = Math.floor(series.length / 2);
    const first = series.slice(0, mid).reduce((a, b) => a + b, 0);
    const second = series.slice(mid).reduce((a, b) => a + b, 0);
    if (second > first * 1.1) trendLabel = 'positive';
    else if (second < first * 0.9) trendLabel = 'negative';
  }

  // Top device
  const topDevice = data.deviceBreakdown[0]?.name ?? 'unknown';
  const mobileCount = data.deviceBreakdown.find((d) => /mobile/i.test(d.name))?.count ?? 0;
  const desktopCount = data.deviceBreakdown.find((d) => /desktop/i.test(d.name))?.count ?? 0;
  const totalDeviceOpens = mobileCount + desktopCount;
  const mobilePct = totalDeviceOpens > 0 ? Math.round((mobileCount / totalDeviceOpens) * 100) : 0;

  // Outlook flag
  const outlookCount = data.emailClientBreakdown.find((c) => /outlook/i.test(c.name))?.count ?? 0;
  const totalClientOpens = data.emailClientBreakdown.reduce((a, b) => a + b.count, 0);
  const outlookPct =
    totalClientOpens > 0 ? Math.round((outlookCount / totalClientOpens) * 100) : 0;

  // Geo concentration
  const topGeoCount = data.geoBreakdown[0]?.count ?? 0;
  const totalGeoOpens = data.geoBreakdown.reduce((a, b) => a + b.count, 0);
  const topGeoPct =
    totalGeoOpens > 0 ? Math.round((topGeoCount / totalGeoOpens) * 100) : 0;
  const topGeoName = data.geoBreakdown[0]?.name ?? 'unknown';

  // Top banner
  const topBanner = data.bannerPerformance.sort((a, b) => b.ctr - a.ctr)[0];

  const lines = [
    `Analyze email signature analytics for a ${days}-day period and provide 3-5 actionable insights.`,
    ``,
    `DATA SUMMARY:`,
    `- Total opens: ${data.totalOpens} (${data.uniqueOpens} unique)`,
    `- Total clicks: ${data.totalClicks} (${data.uniqueClicks} unique)`,
    `- Open rate: ${openRate}% (benchmark: 20%)`,
    `- Click trend (${days}d): ${trendLabel}`,
    `- Top device: ${topDevice} (mobile ${mobilePct}% vs desktop ${100 - mobilePct}%)`,
    `- Outlook share: ${outlookPct}% of opens (flag if > 40% — rendering concerns)`,
    `- Top geography: ${topGeoName} at ${topGeoPct}% of opens (flag if > 80% — concentration risk)`,
    topBanner
      ? `- Best banner CTR: ${topBanner.ctr}% for "${topBanner.prompt}" (benchmark: 2%)`
      : `- No active banners with performance data`,
    ``,
    `Return ONLY valid JSON with exactly this shape:`,
    `{ "insights": [{ "type": "win"|"warning"|"opportunity"|"action", "title": string, "description": string, "priority": number (1-10), "suggestedAction": string|null }] }`,
    ``,
    `Rules:`,
    `- Generate 3-5 insights — no more, no less.`,
    `- type "win": positive performance worth celebrating.`,
    `- type "warning": risk or declining metric that needs attention.`,
    `- type "opportunity": untapped potential the user can act on.`,
    `- type "action": concrete next step to improve performance.`,
    `- description: max 2 sentences, specific to the data above.`,
    `- suggestedAction: one concrete action (e.g. "Test a bold CTA banner") or null.`,
    `- priority 10 = most urgent. Sort descending by priority.`,
    `- No emojis, no markdown formatting — return raw JSON only.`,
  ];

  return lines.join('\n');
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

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
      ANTHROPIC_API_KEY: anthropicApiKey,
    } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'ANTHROPIC_API_KEY',
    ] as const);

    // Verify JWT — user must be authenticated
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    // Parse body
    const body = await req.json().catch(() => ({}));
    const { period, days } = parseInsightsPeriod(body);

    console.log(`[generate-analytics-insights] userId=${user.id} period=${period}`);

    // Fetch analytics using service role so we bypass per-table RLS for aggregation
    // Note: user_id filter is applied explicitly in fetchAnalyticsData so data is still scoped.
    const serviceDb = createClient(supabaseUrl, supabaseServiceKey);
    const analyticsData = await fetchAnalyticsData(serviceDb, user.id, days);

    // Build prompt and call Claude
    const prompt = buildInsightsPrompt(analyticsData, days);

    const apiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicApiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!apiResponse.ok) {
      const errText = await apiResponse.text();
      console.error(
        `[generate-analytics-insights] Anthropic API error (${apiResponse.status}): ${errText}`
      );
      return json({ error: 'AI insights generation failed', code: 'AI_GENERATION_FAILED' }, 502);
    }

    const claudeResp = (await apiResponse.json()) as AnthropicApiResponse;
    const textBlock = claudeResp.content.find((b) => b.type === 'text');

    if (!textBlock?.text) {
      console.error('[generate-analytics-insights] Claude returned no text content');
      return json({ error: 'AI insights generation failed', code: 'AI_EMPTY_RESPONSE' }, 502);
    }

    // Parse and validate insights
    const rawInsights = parseAiInsights(textBlock.text);
    if (!rawInsights) {
      console.error(
        '[generate-analytics-insights] Failed to parse Claude JSON:',
        textBlock.text
      );
      return json({ error: 'Failed to parse AI response', code: 'AI_INVALID_RESPONSE' }, 502);
    }

    console.log(
      `[generate-analytics-insights] success: ${rawInsights.length} insights for user ${user.id}. tokens_in=${claudeResp.usage?.input_tokens ?? 0} tokens_out=${claudeResp.usage?.output_tokens ?? 0}`
    );

    return json({ insights: rawInsights });
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json(
        {
          error: 'Server configuration error',
          code: 'MISSING_ENV',
          missing: err.keys,
        },
        500
      );
    }
    console.error('[generate-analytics-insights] Unexpected error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
