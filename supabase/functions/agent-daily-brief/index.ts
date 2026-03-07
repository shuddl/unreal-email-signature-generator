import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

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
  keyMetrics: {
    opens24h: number;
    opensDelta: number;
    clicks24h: number;
    clicksDelta: number;
    ctr24h: number;
    ctrDelta: number;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Get user from auth header
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

    // Query analytics for last 24h and previous 24h
    const [curr24, prev24] = await Promise.all([
      supabase
        .from('analytics_events')
        .select('event_type')
        .eq('user_id', user.id)
        .gte('created_at', yesterday.toISOString()),
      supabase
        .from('analytics_events')
        .select('event_type')
        .eq('user_id', user.id)
        .gte('created_at', twoDaysAgo.toISOString())
        .lt('created_at', yesterday.toISOString()),
    ]);

    const opens24h = (curr24.data ?? []).filter((e: { event_type: string }) => e.event_type === 'open').length;
    const opensPrev24h = (prev24.data ?? []).filter((e: { event_type: string }) => e.event_type === 'open').length;
    const clicks24h = (curr24.data ?? []).filter((e: { event_type: string }) => e.event_type === 'click').length;
    const clicksPrev24h = (prev24.data ?? []).filter((e: { event_type: string }) => e.event_type === 'click').length;
    const ctr24h = opens24h > 0 ? Math.round((clicks24h / opens24h) * 10000) / 100 : 0;
    const ctrPrev24h = opensPrev24h > 0 ? Math.round((clicksPrev24h / opensPrev24h) * 10000) / 100 : 0;

    // Query top signature variant by clicks
    const { data: topVariantData } = await supabase
      .from('signature_clicks')
      .select('variant_id, signature_variants(name)')
      .eq('user_id', user.id)
      .gte('created_at', yesterday.toISOString())
      .limit(100);

    const variantCounts: Record<string, { name: string; count: number }> = {};
    for (const row of (topVariantData ?? []) as Array<{ variant_id: string; signature_variants: { name: string } | null }>) {
      if (row.variant_id) {
        if (!variantCounts[row.variant_id]) {
          variantCounts[row.variant_id] = {
            name: row.signature_variants?.name ?? 'Unknown',
            count: 0,
          };
        }
        variantCounts[row.variant_id].count++;
      }
    }
    const topEntry = Object.values(variantCounts).sort((a, b) => b.count - a.count)[0] ?? null;

    // Query pending tasks and active experiment count
    const [tasksRes, experimentsRes] = await Promise.all([
      supabase
        .from('agent_tasks')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'pending'),
      supabase
        .from('signature_variants')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true),
    ]);

    const pendingTaskCount = (tasksRes.data ?? []).length;
    const activeVariantCount = (experimentsRes.data ?? []).length;

    // Build brief bullets
    const bullets: BriefBullet[] = [];
    const clicksDelta = clicks24h - clicksPrev24h;
    const opensDelta = opens24h - opensPrev24h;
    const ctrDelta = ctr24h - ctrPrev24h;

    if (clicksDelta > 0) {
      const pct = clicksPrev24h > 0 ? Math.round((clicksDelta / clicksPrev24h) * 100) : 100;
      bullets.push({ type: 'win', text: `Signature clicks up ${pct}% vs yesterday (${clicks24h} total)`, metric: 'clicks', delta: clicksDelta });
    } else if (clicksDelta < 0) {
      const pct = clicksPrev24h > 0 ? Math.round((Math.abs(clicksDelta) / clicksPrev24h) * 100) : 0;
      bullets.push({ type: 'loss', text: `Signature clicks down ${pct}% vs yesterday (${clicks24h} total)`, metric: 'clicks', delta: clicksDelta });
    }

    if (Math.abs(opensDelta) > 5) {
      bullets.push({
        type: opensDelta > 0 ? 'win' : 'loss',
        text: `Email opens ${opensDelta > 0 ? 'up' : 'down'} to ${opens24h} (${opensDelta > 0 ? '+' : ''}${opensDelta})`,
        metric: 'opens',
        delta: opensDelta,
      });
    }

    if (topEntry && topEntry.count > 0) {
      bullets.push({ type: 'change', text: `Top variant: "${topEntry.name}" with ${topEntry.count} clicks` });
    }

    if (pendingTaskCount > 0) {
      bullets.push({ type: 'action', text: `${pendingTaskCount} task${pendingTaskCount > 1 ? 's' : ''} waiting for your approval` });
    }

    if (bullets.length < 3 && activeVariantCount === 0) {
      bullets.push({ type: 'action', text: 'Create a signature variant with a tracked CTA to start measuring' });
    }

    if (bullets.length < 3) {
      bullets.push({ type: 'action', text: 'Schedule a campaign to boost engagement this week' });
    }

    const brief: DailyBrief = {
      generatedAt: now.toISOString(),
      bullets: bullets.slice(0, 5),
      topSignatureVariant: topEntry?.name ?? null,
      recommendedAction: bullets.find((b) => b.type === 'action')?.text ?? null,
      keyMetrics: { opens24h, opensDelta, clicks24h, clicksDelta, ctr24h, ctrDelta },
    };

    // Log the run
    await supabase.from('agent_runs').insert({
      user_id: user.id,
      run_type: 'daily_brief',
      start_time: now.toISOString(),
      end_time: new Date().toISOString(),
      status: 'completed',
      output: brief as unknown as Record<string, unknown>,
    });

    return new Response(JSON.stringify(brief), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
