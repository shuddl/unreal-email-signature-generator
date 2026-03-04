import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildSystemPrompt, buildDailyBriefPrompt, AgentContext, DailyBrief } from './prompts.ts';
import { AGENT_TOOLS, executeTool } from './tools.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface OrchestratorPayload {
  user_id: string;
  run_type: 'daily_brief' | 'anomaly_check' | 'llm_brief';
}

// BriefBullet and DailyBrief are imported from ./prompts.ts

interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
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

// ─── LLM Brief (Phase 2) ──────────────────────────────────────────────────────
//
// Runs the deterministic daily_brief first, then feeds the results to Claude
// via the Anthropic Messages API. Claude may call tools to create tasks,
// propose variants, or draft campaigns — all of which are gated behind user
// approval (status='pending' / status='draft').
//
// Assumptions:
// - ANTHROPIC_API_KEY is available as a Deno env variable (set via supabase secrets)
// - Agent profile is stored in agent_profiles table; if no profile exists the
//   run falls back to a default context rather than failing
// - Claude model: claude-haiku-4-5-20251001 (cost-efficient for daily brief)
// - Maximum tool call loop depth: 5 iterations to prevent infinite loops
// - Tool errors are logged but do not abort the run; Claude receives the error
//   as a tool_result so it can adjust

interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: AnthropicContent[] | string;
}

interface AnthropicContent {
  type: string;
  [key: string]: unknown;
}

interface AnthropicToolUse {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
}

interface AnthropicApiResponse {
  id: string;
  type: string;
  role: string;
  content: AnthropicContent[];
  stop_reason: string | null;
  usage?: { input_tokens: number; output_tokens: number };
}

async function runLlmBrief(
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<{ output: Record<string, unknown>; tasksCreated: number }> {
  const anthropicApiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!anthropicApiKey) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }

  // Step 1: Run the deterministic daily brief to gather structured context
  const deterministicResult = await runDailyBrief(db, userId);
  const brief = deterministicResult.output as unknown as DailyBrief;

  // Step 2: Load agent profile for personalisation context
  // Falls back to a neutral default if no profile exists yet
  const { data: profileRow } = await db
    .from('agent_profiles')
    .select('role_title, tone, brand_voice, banned_phrases, icp_definitions, primary_offer')
    .eq('user_id', userId)
    .maybeSingle();

  const agentCtx: AgentContext = {
    roleTitle: profileRow?.role_title ?? 'Growth Marketer',
    tone: (profileRow?.tone ?? 'direct') as AgentContext['tone'],
    brandVoice: profileRow?.brand_voice ?? null,
    bannedPhrases: profileRow?.banned_phrases ?? [],
    primaryOffer: profileRow?.primary_offer ?? null,
    icpDefinitions: profileRow?.icp_definitions ?? [],
  };

  // Count pending tasks for context
  const { count: pendingCount } = await db
    .from('agent_tasks')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'pending');

  // Step 3: Build prompts
  const systemPrompt = buildSystemPrompt(agentCtx);
  const userPrompt = buildDailyBriefPrompt(agentCtx, {
    brief,
    pendingTasks: pendingCount ?? 0,
    topVariant: brief.topSignatureVariant,
  });

  console.log(`[agent-orchestrator] llm_brief: starting Claude call for user ${userId}`);

  // Step 4: Agentic tool-call loop (max 5 iterations)
  const messages: AnthropicMessage[] = [{ role: 'user', content: userPrompt }];
  let tasksCreatedByLlm = 0;
  let llmOutput: Record<string, unknown> = {};
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (let iteration = 0; iteration < 5; iteration++) {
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
        system: systemPrompt,
        tools: AGENT_TOOLS,
        messages,
      }),
    });

    if (!apiResponse.ok) {
      const errText = await apiResponse.text();
      console.error(`[agent-orchestrator] llm_brief: Anthropic API error (${apiResponse.status}): ${errText}`);
      throw new Error(`Anthropic API returned ${apiResponse.status}: ${errText}`);
    }

    const claudeResp = (await apiResponse.json()) as AnthropicApiResponse;

    // Accumulate token usage for observability
    totalInputTokens += claudeResp.usage?.input_tokens ?? 0;
    totalOutputTokens += claudeResp.usage?.output_tokens ?? 0;

    // Append Claude's response to the conversation history
    messages.push({ role: 'assistant', content: claudeResp.content });

    // If Claude is done (no more tool calls), extract final text output and break
    if (claudeResp.stop_reason !== 'tool_use') {
      const textBlock = claudeResp.content.find((b) => b.type === 'text');
      if (textBlock && typeof textBlock['text'] === 'string') {
        try {
          llmOutput = JSON.parse(textBlock['text'] as string);
        } catch {
          // Claude returned non-JSON text — store it raw
          llmOutput = { raw: textBlock['text'] };
        }
      }
      console.log(
        `[agent-orchestrator] llm_brief: Claude finished after ${iteration + 1} iteration(s). tokens_in=${totalInputTokens} tokens_out=${totalOutputTokens}`,
      );
      break;
    }

    // Step 5: Execute any tool calls Claude requested
    const toolUseBlocks = claudeResp.content.filter(
      (b): b is AnthropicContent & AnthropicToolUse => b.type === 'tool_use',
    );

    const toolResultContents: AnthropicContent[] = [];

    for (const toolCall of toolUseBlocks) {
      const toolName = toolCall.name as string;
      const toolInput = toolCall.input as Record<string, unknown>;
      const toolUseId = toolCall.id as string;

      console.log(`[agent-orchestrator] llm_brief: executing tool ${toolName} (call_id=${toolUseId})`);

      let toolResult: unknown;
      try {
        toolResult = await executeTool(toolName, toolInput, db, userId);

        // Count tasks created by LLM tools
        if (
          toolName === 'create_agent_task' ||
          toolName === 'propose_signature_variant' ||
          toolName === 'draft_campaign'
        ) {
          tasksCreatedByLlm += 1;
        }
      } catch (toolErr) {
        const errMsg = toolErr instanceof Error ? toolErr.message : 'Unknown tool error';
        console.error(`[agent-orchestrator] llm_brief: tool ${toolName} error: ${errMsg}`);
        toolResult = { error: errMsg };
      }

      toolResultContents.push({
        type: 'tool_result',
        tool_use_id: toolUseId,
        content: JSON.stringify(toolResult),
      });
    }

    // Feed tool results back to Claude for next iteration
    messages.push({ role: 'user', content: toolResultContents });
  }

  const totalTasksCreated = deterministicResult.tasksCreated + tasksCreatedByLlm;

  console.log(
    `[agent-orchestrator] llm_brief: complete. deterministic_tasks=${deterministicResult.tasksCreated} llm_tasks=${tasksCreatedByLlm} total=${totalTasksCreated}`,
  );

  return {
    output: {
      source: 'llm_brief',
      deterministic_brief: deterministicResult.output,
      llm_insights: llmOutput,
      token_usage: { input: totalInputTokens, output: totalOutputTokens },
    },
    tasksCreated: totalTasksCreated,
  };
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

    if (run_type !== 'daily_brief' && run_type !== 'anomaly_check' && run_type !== 'llm_brief') {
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
      } else if (run_type === 'llm_brief') {
        result = await runLlmBrief(db, user_id);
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
