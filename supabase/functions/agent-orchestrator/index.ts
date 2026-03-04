import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface OrchestratorPayload {
  user_id: string;
  run_type: 'daily_brief' | 'anomaly_check';
}

interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[];
  topSignatureVariant: string | null;
  recommendedAction: string | null;
}

interface AgentTaskInsert {
  user_id: string;
  type: string;
  title: string;
  description: string;
  status: string;
  priority: number;
  payload: Record<string, unknown>;
}

// ─── Daily Brief Logic (deterministic, no LLM) ───────────────────────────────

function generateDailyBrief(data: {
  clicksLast24h: number;
  clicksPrev24h: number;
  topVariantName: string | null;
  openRate: number | null;
  pendingTasks: number;
}): DailyBrief {
  const bullets: BriefBullet[] = [];
  const delta = data.clicksLast24h - data.clicksPrev24h;

  if (delta > 0) {
    bullets.push({
      type: 'win',
      text: `Signature clicks up ${delta} vs yesterday`,
      metric: 'clicks',
      delta,
    });
  } else if (delta < 0) {
    bullets.push({
      type: 'loss',
      text: `Signature clicks down ${Math.abs(delta)} vs yesterday`,
      metric: 'clicks',
      delta,
    });
  }

  if (data.clicksLast24h === 0 && data.clicksPrev24h === 0) {
    bullets.push({
      type: 'action',
      text: 'Set up your first tracked signature CTA to start measuring clicks',
    });
  }

  if (data.openRate !== null && data.openRate > 0.3) {
    bullets.push({
      type: 'win',
      text: 'Open rate above 30% — strong engagement',
      metric: 'openRate',
    });
  } else if (data.openRate !== null && data.openRate < 0.1) {
    bullets.push({
      type: 'loss',
      text: 'Open rate under 10% — consider updating subject lines',
      metric: 'openRate',
    });
  }

  if (data.topVariantName) {
    bullets.push({ type: 'change', text: `Top performing variant: ${data.topVariantName}` });
  }

  if (data.pendingTasks > 0) {
    bullets.push({ type: 'action', text: `${data.pendingTasks} tasks waiting for your approval` });
  }

  if (bullets.length < 3) {
    bullets.push({ type: 'action', text: 'Create a new signature variant to A/B test your CTA' });
  }

  return {
    generatedAt: new Date().toISOString(),
    bullets: bullets.slice(0, 5),
    topSignatureVariant: data.topVariantName,
    recommendedAction: bullets.find((b) => b.type === 'action')?.text ?? null,
  };
}

// ─── Anomaly Detection (z-score) ─────────────────────────────────────────────

function detectAnomaly(
  dailyCounts: number[],
  today: number,
): { isAnomaly: boolean; zScore: number; mean: number; stdDev: number } {
  if (dailyCounts.length < 3) {
    return { isAnomaly: false, zScore: 0, mean: 0, stdDev: 0 };
  }

  const mean = dailyCounts.reduce((a, b) => a + b, 0) / dailyCounts.length;
  const variance =
    dailyCounts.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / dailyCounts.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0) {
    return { isAnomaly: false, zScore: 0, mean, stdDev };
  }

  const zScore = (today - mean) / stdDev;
  return { isAnomaly: Math.abs(zScore) > 2, zScore, mean, stdDev };
}

// ─── Run Handlers ─────────────────────────────────────────────────────────────

async function runDailyBrief(
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<{ output: Record<string, unknown>; tasksCreated: number }> {
  const now = new Date();
  const last24hStart = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const prev24hStart = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();

  // Get user's signature variant IDs
  const { data: variants } = await db
    .from('signature_variants')
    .select('id, name')
    .eq('user_id', userId);

  const variantIds = (variants ?? []).map((v: { id: string; name: string }) => v.id);

  // Count clicks last 24h vs prior 24h
  let clicksLast24h = 0;
  let clicksPrev24h = 0;
  let topVariantName: string | null = null;

  if (variantIds.length > 0) {
    const { data: recentClicks } = await db
      .from('signature_clicks')
      .select('variant_id')
      .in('variant_id', variantIds)
      .gte('clicked_at', last24hStart);

    const { data: prevClicks } = await db
      .from('signature_clicks')
      .select('variant_id')
      .in('variant_id', variantIds)
      .gte('clicked_at', prev24hStart)
      .lt('clicked_at', last24hStart);

    clicksLast24h = (recentClicks ?? []).length;
    clicksPrev24h = (prevClicks ?? []).length;

    // Find top performing variant by click count over last 24h
    const countByVariant = new Map<string, number>();
    for (const click of recentClicks ?? []) {
      countByVariant.set(click.variant_id, (countByVariant.get(click.variant_id) ?? 0) + 1);
    }

    if (countByVariant.size > 0) {
      const topVariantId = Array.from(countByVariant.entries()).sort(
        ([, a], [, b]) => b - a,
      )[0][0];
      const found = (variants ?? []).find(
        (v: { id: string; name: string }) => v.id === topVariantId,
      );
      topVariantName = found?.name ?? null;
    }
  }

  // Count pending agent tasks
  const { count: pendingCount } = await db
    .from('agent_tasks')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'pending');

  // Query open rate from analytics_events (last 24h)
  const { data: analyticsEvents } = await db
    .from('analytics_events')
    .select('event_type')
    .eq('user_id', userId)
    .gte('created_at', last24hStart);

  let openRate: number | null = null;
  if (analyticsEvents && analyticsEvents.length > 0) {
    const opens = analyticsEvents.filter(
      (e: { event_type: string }) => e.event_type === 'open',
    ).length;
    const total = analyticsEvents.length;
    openRate = total > 0 ? opens / total : null;
  }

  // Generate the brief
  const brief = generateDailyBrief({
    clicksLast24h,
    clicksPrev24h,
    topVariantName,
    openRate,
    pendingTasks: pendingCount ?? 0,
  });

  // Build agent tasks for recommended actions
  const tasksToInsert: AgentTaskInsert[] = [];

  if (brief.recommendedAction) {
    tasksToInsert.push({
      user_id: userId,
      type: 'recommendation',
      title: 'Daily brief recommendation',
      description: brief.recommendedAction,
      status: 'pending',
      priority: 5,
      payload: {
        source: 'daily_brief',
        brief_generated_at: brief.generatedAt,
        clicks_last_24h: clicksLast24h,
        clicks_prev_24h: clicksPrev24h,
        top_variant: topVariantName,
      },
    });
  }

  if (tasksToInsert.length > 0) {
    await db.from('agent_tasks').insert(tasksToInsert);
  }

  return {
    output: brief as unknown as Record<string, unknown>,
    tasksCreated: tasksToInsert.length,
  };
}

async function runAnomalyCheck(
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<{ output: Record<string, unknown>; tasksCreated: number }> {
  const now = new Date();

  // Get user's signature variant IDs
  const { data: variants } = await db
    .from('signature_variants')
    .select('id')
    .eq('user_id', userId);

  const variantIds = (variants ?? []).map((v: { id: string }) => v.id);

  if (variantIds.length === 0) {
    return {
      output: { message: 'No signature variants found, skipping anomaly check' },
      tasksCreated: 0,
    };
  }

  // Gather last 7 days of click data bucketed by day
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: clicks } = await db
    .from('signature_clicks')
    .select('clicked_at')
    .in('variant_id', variantIds)
    .gte('clicked_at', sevenDaysAgo);

  // Bucket clicks by calendar day (UTC)
  const dayBuckets = new Map<string, number>();
  for (const click of clicks ?? []) {
    const day = (click.clicked_at as string).slice(0, 10);
    dayBuckets.set(day, (dayBuckets.get(day) ?? 0) + 1);
  }

  // Build array of last 7 days (excluding today)
  const todayKey = now.toISOString().slice(0, 10);
  const historicalCounts: number[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    if (key !== todayKey) {
      historicalCounts.push(dayBuckets.get(key) ?? 0);
    }
  }

  const todayCount = dayBuckets.get(todayKey) ?? 0;
  const { isAnomaly, zScore, mean, stdDev } = detectAnomaly(historicalCounts, todayCount);

  const output: Record<string, unknown> = {
    today_clicks: todayCount,
    historical_mean: Math.round(mean * 100) / 100,
    historical_std_dev: Math.round(stdDev * 100) / 100,
    z_score: Math.round(zScore * 100) / 100,
    is_anomaly: isAnomaly,
  };

  let tasksCreated = 0;

  if (isAnomaly) {
    const direction = zScore > 0 ? 'spike' : 'drop';
    const title =
      direction === 'spike'
        ? `Unusual click spike detected (${todayCount} clicks vs ${Math.round(mean)} avg)`
        : `Unusual click drop detected (${todayCount} clicks vs ${Math.round(mean)} avg)`;

    await db.from('agent_tasks').insert({
      user_id: userId,
      type: 'recommendation',
      title,
      description:
        direction === 'spike'
          ? 'Your signature clicks are significantly above average today. Consider capturing this momentum with a new campaign.'
          : 'Your signature clicks are significantly below average today. Review your active signatures and CTAs.',
      status: 'pending',
      priority: 7,
      payload: {
        source: 'anomaly_check',
        anomaly_type: direction,
        today_clicks: todayCount,
        historical_mean: mean,
        z_score: zScore,
      },
    });

    tasksCreated = 1;
  }

  return { output, tasksCreated };
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // This function is called with service role auth (from cron or internal trigger)
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Verify service role key in bearer token
    const token = authHeader.replace('Bearer ', '');
    if (token !== supabaseServiceKey) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const body: OrchestratorPayload = await req.json();
    const { user_id, run_type } = body;

    if (!user_id || !run_type) {
      return new Response(JSON.stringify({ error: 'Missing user_id or run_type' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (run_type !== 'daily_brief' && run_type !== 'anomaly_check') {
      return new Response(JSON.stringify({ error: 'Invalid run_type' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Service-role client for all operations
    const db = createClient(supabaseUrl, supabaseServiceKey);

    // Insert a run record (started)
    const { data: run, error: runInsertError } = await db
      .from('agent_runs')
      .insert({
        user_id,
        run_type,
        started_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (runInsertError || !run) {
      return new Response(JSON.stringify({ error: 'Failed to create run record' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const runId: string = run.id;

    // Execute the appropriate run type
    let result: { output: Record<string, unknown>; tasksCreated: number };
    try {
      if (run_type === 'daily_brief') {
        result = await runDailyBrief(db, user_id);
      } else {
        result = await runAnomalyCheck(db, user_id);
      }
    } catch (runError) {
      const errorMessage = runError instanceof Error ? runError.message : 'Unknown error';
      await db
        .from('agent_runs')
        .update({ completed_at: new Date().toISOString(), error: errorMessage })
        .eq('id', runId);

      return new Response(JSON.stringify({ error: 'Run failed', detail: errorMessage }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Mark run completed
    await db
      .from('agent_runs')
      .update({ completed_at: new Date().toISOString(), output: result.output })
      .eq('id', runId);

    return new Response(
      JSON.stringify({
        success: true,
        run_id: runId,
        tasks_created: result.tasksCreated,
        output: result.output,
      }),
      { headers: { 'Content-Type': 'application/json', ...corsHeaders } },
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
