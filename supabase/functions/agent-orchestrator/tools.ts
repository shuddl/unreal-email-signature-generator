// ─── Tool Calling Contracts ───────────────────────────────────────────────────
//
// Tool definitions for Claude's tool_use feature (Anthropic SDK format).
// Each tool maps to a Supabase operation in executeTool().
//
// Assumptions:
// - All tools require a service-role Supabase client and an authenticated user_id
// - create_agent_task and propose_signature_variant always create tasks with
//   status='pending' — no auto-execution without approval
// - draft_campaign always creates records with status='draft' — never auto-sends
// - read_analytics_summary returns aggregated stats only — no raw PII
// - Tool outputs are returned as plain objects; Claude receives them as tool_result

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ─── Tool Definitions (Anthropic API format) ──────────────────────────────────

export const AGENT_TOOLS = [
  {
    name: 'read_analytics_summary',
    description:
      "Read the user's analytics data including signature click counts and open rates for a given time period.",
    input_schema: {
      type: 'object' as const,
      properties: {
        period: {
          type: 'string',
          enum: ['24h', '7d', '30d'],
          description: 'Time window to aggregate analytics over.',
        },
      },
      required: ['period'],
    },
  },
  {
    name: 'create_agent_task',
    description:
      'Create a new task for the user to review and approve. Use this to surface recommendations, experiments, or actions that require human sign-off before execution.',
    input_schema: {
      type: 'object' as const,
      properties: {
        type: {
          type: 'string',
          enum: ['signature_update', 'campaign_draft', 'recommendation', 'experiment'],
          description: 'Category of task.',
        },
        title: {
          type: 'string',
          description: 'Short task title (max 80 chars).',
        },
        description: {
          type: 'string',
          description: 'Detailed description of the action to take and why.',
        },
        priority: {
          type: 'number',
          minimum: 1,
          maximum: 10,
          description: 'Task priority from 1 (low) to 10 (urgent). Default: 5.',
        },
        payload: {
          type: 'object',
          description: 'Arbitrary structured data attached to the task (e.g. draft copy, variant config).',
        },
      },
      required: ['type', 'title', 'description'],
    },
  },
  {
    name: 'propose_signature_variant',
    description:
      'Propose a new email signature CTA variant for A/B testing. Always creates a pending task — requires user approval before the variant is activated.',
    input_schema: {
      type: 'object' as const,
      properties: {
        variantName: {
          type: 'string',
          description: 'Human-readable name for this variant (e.g. "Curiosity hook v2").',
        },
        ctaLabel: {
          type: 'string',
          description: 'The call-to-action button text shown in the signature.',
        },
        ctaDestinationUrl: {
          type: 'string',
          description: 'The URL the CTA button links to.',
        },
        rationale: {
          type: 'string',
          description: 'One sentence explaining why this variant is expected to outperform the current CTA.',
        },
      },
      required: ['variantName', 'ctaLabel', 'ctaDestinationUrl', 'rationale'],
    },
  },
  {
    name: 'draft_campaign',
    description:
      'Create a campaign draft for the user to review. Never auto-sends — always requires user approval before any message is dispatched.',
    input_schema: {
      type: 'object' as const,
      properties: {
        name: {
          type: 'string',
          description: 'Campaign name / internal label.',
        },
        channel: {
          type: 'string',
          enum: ['email', 'social_x', 'social_linkedin'],
          description: 'Distribution channel for the campaign.',
        },
        subjectLine: {
          type: 'string',
          description: 'Email subject line (required for email channel).',
        },
        bodyCopy: {
          type: 'string',
          description: 'Main body copy of the campaign.',
        },
        hook: {
          type: 'string',
          description: 'Opening hook line that grabs attention.',
        },
        ctaLabel: {
          type: 'string',
          description: 'Call-to-action button or link text.',
        },
      },
      required: ['name', 'channel', 'bodyCopy'],
    },
  },
] as const;

// ─── Tool Result Types ─────────────────────────────────────────────────────────

export interface AnalyticsSummaryResult {
  period: string;
  totalClicks: number;
  uniqueVariants: number;
  topVariantId: string | null;
  topVariantName: string | null;
  clicksByDay: Record<string, number>;
}

export interface CreateTaskResult {
  taskId: string;
  type: string;
  status: 'pending';
}

export interface ProposeVariantResult {
  taskId: string;
  variantName: string;
  status: 'pending_approval';
}

export interface DraftCampaignResult {
  campaignId: string;
  name: string;
  channel: string;
  status: 'draft';
}

export type ToolResult =
  | AnalyticsSummaryResult
  | CreateTaskResult
  | ProposeVariantResult
  | DraftCampaignResult
  | { error: string };

// ─── Tool Executor ─────────────────────────────────────────────────────────────
//
// Maps Claude tool_use calls to Supabase operations.
// All writes use the service-role client to bypass RLS.
// All reads are scoped to the authenticated userId.

export async function executeTool(
  toolName: string,
  toolInput: Record<string, unknown>,
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<ToolResult> {
  switch (toolName) {
    case 'read_analytics_summary':
      return executeReadAnalyticsSummary(toolInput, db, userId);

    case 'create_agent_task':
      return executeCreateAgentTask(toolInput, db, userId);

    case 'propose_signature_variant':
      return executeProposeSignatureVariant(toolInput, db, userId);

    case 'draft_campaign':
      return executeDraftCampaign(toolInput, db, userId);

    default:
      console.error(`[agent-orchestrator] Unknown tool requested: ${toolName}`);
      return { error: `Unknown tool: ${toolName}` };
  }
}

// ─── Individual tool implementations ──────────────────────────────────────────

async function executeReadAnalyticsSummary(
  input: Record<string, unknown>,
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<AnalyticsSummaryResult | { error: string }> {
  const period = input.period as '24h' | '7d' | '30d';

  const periodMs: Record<typeof period, number> = {
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
  };

  const since = new Date(Date.now() - periodMs[period]).toISOString();

  // Fetch user's variant IDs first (scoped to userId)
  const { data: variants, error: variantError } = await db
    .from('signature_variants')
    .select('id, name')
    .eq('user_id', userId);

  if (variantError) {
    console.error('[agent-orchestrator] read_analytics_summary variant fetch error:', variantError.message);
    return { error: `Failed to fetch variants: ${variantError.message}` };
  }

  const variantIds = (variants ?? []).map((v: { id: string; name: string }) => v.id);

  if (variantIds.length === 0) {
    console.log(`[agent-orchestrator] read_analytics_summary: no variants for user ${userId}`);
    return {
      period,
      totalClicks: 0,
      uniqueVariants: 0,
      topVariantId: null,
      topVariantName: null,
      clicksByDay: {},
    };
  }

  // Aggregate clicks for the period
  const { data: clicks, error: clickError } = await db
    .from('signature_clicks')
    .select('variant_id, clicked_at')
    .in('variant_id', variantIds)
    .gte('clicked_at', since);

  if (clickError) {
    console.error('[agent-orchestrator] read_analytics_summary click fetch error:', clickError.message);
    return { error: `Failed to fetch clicks: ${clickError.message}` };
  }

  const allClicks = clicks ?? [];

  // Count per variant
  const countByVariant = new Map<string, number>();
  const clicksByDay: Record<string, number> = {};

  for (const click of allClicks) {
    const vid = click.variant_id as string;
    countByVariant.set(vid, (countByVariant.get(vid) ?? 0) + 1);

    // Bucket by calendar day (UTC)
    const day = (click.clicked_at as string).slice(0, 10);
    clicksByDay[day] = (clicksByDay[day] ?? 0) + 1;
  }

  // Find top variant
  let topVariantId: string | null = null;
  let topVariantName: string | null = null;
  let topCount = 0;

  for (const [vid, count] of countByVariant.entries()) {
    if (count > topCount) {
      topCount = count;
      topVariantId = vid;
      const found = (variants ?? []).find((v: { id: string; name: string }) => v.id === vid);
      topVariantName = found?.name ?? null;
    }
  }

  const result: AnalyticsSummaryResult = {
    period,
    totalClicks: allClicks.length,
    uniqueVariants: countByVariant.size,
    topVariantId,
    topVariantName,
    clicksByDay,
  };

  console.log(
    `[agent-orchestrator] read_analytics_summary: ${allClicks.length} clicks over ${period} for user ${userId}`,
  );

  return result;
}

async function executeCreateAgentTask(
  input: Record<string, unknown>,
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<CreateTaskResult | { error: string }> {
  const taskType = input.type as string;
  const title = input.title as string;
  const description = input.description as string;
  const priority = typeof input.priority === 'number' ? input.priority : 5;
  const payload = (input.payload as Record<string, unknown>) ?? {};

  const { data, error } = await db
    .from('agent_tasks')
    .insert({
      user_id: userId,
      type: taskType,
      title,
      description,
      status: 'pending',
      priority,
      payload,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[agent-orchestrator] create_agent_task insert error:', error?.message);
    return { error: `Failed to create task: ${error?.message ?? 'unknown'}` };
  }

  console.log(
    `[agent-orchestrator] create_agent_task: created task ${data.id} (type=${taskType}) for user ${userId}`,
  );

  return { taskId: data.id, type: taskType, status: 'pending' };
}

async function executeProposeSignatureVariant(
  input: Record<string, unknown>,
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<ProposeVariantResult | { error: string }> {
  // Proposal is stored as an agent_task with type='signature_update'
  // so the user can review and approve before any variant is created in signature_variants
  const variantName = input.variantName as string;
  const ctaLabel = input.ctaLabel as string;
  const ctaDestinationUrl = input.ctaDestinationUrl as string;
  const rationale = input.rationale as string;

  const payload = {
    source: 'llm_brief',
    variant_name: variantName,
    cta_label: ctaLabel,
    cta_destination_url: ctaDestinationUrl,
    rationale,
    requires_approval: true,
  };

  const { data, error } = await db
    .from('agent_tasks')
    .insert({
      user_id: userId,
      type: 'signature_update',
      title: `New signature variant: ${variantName}`,
      description: rationale,
      status: 'pending',
      priority: 6,
      payload,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[agent-orchestrator] propose_signature_variant insert error:', error?.message);
    return { error: `Failed to create variant proposal: ${error?.message ?? 'unknown'}` };
  }

  console.log(
    `[agent-orchestrator] propose_signature_variant: task ${data.id} created for variant "${variantName}" (user ${userId})`,
  );

  return { taskId: data.id, variantName, status: 'pending_approval' };
}

async function executeDraftCampaign(
  input: Record<string, unknown>,
  db: ReturnType<typeof createClient>,
  userId: string,
): Promise<DraftCampaignResult | { error: string }> {
  const name = input.name as string;
  const channel = input.channel as string;
  const subjectLine = (input.subjectLine as string | undefined) ?? null;
  const bodyCopy = input.bodyCopy as string;
  const hook = (input.hook as string | undefined) ?? null;
  const ctaLabel = (input.ctaLabel as string | undefined) ?? null;

  // Store creative fields in campaign audience metadata so the draft can be reviewed
  // without dispatching any messages.
  const audience = {
    source: 'llm_brief',
    subject_line: subjectLine,
    body_copy: bodyCopy,
    hook,
    cta_label: ctaLabel,
  };

  // status='draft' ensures the campaign is never dispatched until explicitly approved.
  const { data, error } = await db
    .from('agent_campaigns')
    .insert({
      user_id: userId,
      name,
      channel,
      status: 'draft',
      goals: { target_ctr: 0.05, target_replies: 10 },
      audience,
      schedule: {},
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[agent-orchestrator] draft_campaign insert error:', error?.message);
    return { error: `Failed to create campaign draft: ${error?.message ?? 'unknown'}` };
  }

  console.log(
    `[agent-orchestrator] draft_campaign: campaign ${data.id} (${channel}) created for user ${userId}`,
  );

  return { campaignId: data.id, name, channel, status: 'draft' };
}
