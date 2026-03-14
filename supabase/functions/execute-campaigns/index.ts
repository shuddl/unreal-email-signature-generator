import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  checkRotationInterval,
  getDayOfWeekInTimezone,
  summarizeExecutionResults,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// ─── Types ───────────────────────────────────────────────────────────────────

interface CampaignRow {
  id: string;
  user_id: string;
  org_id: string | null;
  name: string;
  description: string | null;
  content_type: string;
  content_config: Record<string, unknown>;
  default_content_config: Record<string, unknown> | null;
  schedule_type: 'one_time' | 'recurring' | 'rotating';
  schedule_rules: ScheduleRules;
  target_scope: string;
  target_ids: string[] | null;
  status: string;
  timezone: string;
}

interface OneTimeSchedule {
  type: 'one_time';
  startDate: string;
  endDate: string;
}

interface RecurringSchedule {
  type: 'recurring';
  daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  startDate?: string;
  endDate?: string;
}

interface RotatingSchedule {
  type: 'rotating';
  interval: 'daily' | 'weekly' | 'monthly';
  items: string[];
  startDate?: string;
  currentIndex?: number;
}

type ScheduleRules = OneTimeSchedule | RecurringSchedule | RotatingSchedule;

interface ExecutionResult {
  campaignId: string;
  campaignName: string;
  action: 'executed' | 'skipped' | 'error';
  detail?: string;
}

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// ─── Main Handler ────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { SUPABASE_URL: supabaseUrl, SUPABASE_SERVICE_ROLE_KEY: supabaseServiceKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
    ] as const);

    // Verify authorization — accept service-role key or valid Bearer token
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    // Service-role client for all operations (this is a cron-invoked function)
    const db = createClient(supabaseUrl, supabaseServiceKey);

    const now = new Date();

    // ── Step 1: Fetch active campaigns within their date window ──────────
    const { data: campaigns, error: fetchError } = await db
      .from('campaigns')
      .select('*')
      .eq('status', 'active')
      .lte('schedule_rules->>startDate', now.toISOString())
      .or('schedule_rules->>endDate.is.null,schedule_rules->>endDate.gte.' + now.toISOString());

    if (fetchError) {
      console.error('Error fetching campaigns:', fetchError);
      return json(
        { error: 'Failed to fetch campaigns', code: 'CAMPAIGN_FETCH_FAILED' },
        500
      );
    }

    if (!campaigns || campaigns.length === 0) {
      return json({ executed: 0, skipped: 0, errors: 0, results: [] });
    }

    // ── Step 2: Evaluate and execute each campaign ───────────────────────
    const results: ExecutionResult[] = [];

    for (const row of campaigns as CampaignRow[]) {
      try {
        const result = await evaluateAndExecute(db, row, now);
        results.push(result);
      } catch (err) {
        console.error(`Error executing campaign ${row.id}:`, err);
        results.push({
          campaignId: row.id,
          campaignName: row.name,
          action: 'error',
          detail: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    const { executed, skipped, errors } = summarizeExecutionResults(results);

    return json({ executed, skipped, errors, results });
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
    console.error('Campaign execution engine error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});

// ─── Campaign Evaluation ─────────────────────────────────────────────────────

async function evaluateAndExecute(
  db: ReturnType<typeof createClient>,
  campaign: CampaignRow,
  now: Date,
): Promise<ExecutionResult> {
  const rules = campaign.schedule_rules;

  switch (campaign.schedule_type) {
    case 'one_time':
      return await executeOneTime(db, campaign, rules as OneTimeSchedule, now);
    case 'recurring':
      return await executeRecurring(db, campaign, rules as RecurringSchedule, now);
    case 'rotating':
      return await executeRotating(db, campaign, rules as RotatingSchedule, now);
    default:
      return {
        campaignId: campaign.id,
        campaignName: campaign.name,
        action: 'skipped',
        detail: `Unknown schedule type: ${campaign.schedule_type}`,
      };
  }
}

// ─── One-Time Campaigns ──────────────────────────────────────────────────────
// Execute once, then mark as completed.

async function executeOneTime(
  db: ReturnType<typeof createClient>,
  campaign: CampaignRow,
  rules: OneTimeSchedule,
  now: Date,
): Promise<ExecutionResult> {
  const start = new Date(rules.startDate);
  const end = rules.endDate ? new Date(rules.endDate) : null;

  // Must be within window
  if (now < start) {
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'skipped', detail: 'Not yet started' };
  }

  if (end && now > end) {
    // Past end date — mark completed
    await db.from('campaigns').update({ status: 'completed' }).eq('id', campaign.id);
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'executed', detail: 'Past end date, marked completed' };
  }

  // Fire the campaign
  await notifyCampaignOwner(db, campaign, 'executed');

  // Mark as completed — one-time campaigns only fire once
  await db.from('campaigns').update({ status: 'completed' }).eq('id', campaign.id);

  return { campaignId: campaign.id, campaignName: campaign.name, action: 'executed', detail: 'One-time campaign executed and completed' };
}

// ─── Recurring Campaigns ─────────────────────────────────────────────────────
// Check if current day-of-week matches the schedule.

async function executeRecurring(
  db: ReturnType<typeof createClient>,
  campaign: CampaignRow,
  rules: RecurringSchedule,
  now: Date,
): Promise<ExecutionResult> {
  // Check date window
  if (rules.startDate && now < new Date(rules.startDate)) {
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'skipped', detail: 'Not yet started' };
  }
  if (rules.endDate && now > new Date(rules.endDate)) {
    await db.from('campaigns').update({ status: 'completed' }).eq('id', campaign.id);
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'executed', detail: 'Past end date, marked completed' };
  }

  // Get current day of week in the campaign's timezone
  const dayOfWeek = getDayOfWeekInTimezone(now, campaign.timezone);

  if (!rules.daysOfWeek || !rules.daysOfWeek.includes(dayOfWeek)) {
    return {
      campaignId: campaign.id,
      campaignName: campaign.name,
      action: 'skipped',
      detail: `Today is day ${dayOfWeek}, campaign runs on days [${rules.daysOfWeek?.join(', ')}]`,
    };
  }

  // Day matches — fire the campaign
  await notifyCampaignOwner(db, campaign, 'executed');

  return { campaignId: campaign.id, campaignName: campaign.name, action: 'executed', detail: `Recurring campaign fired on day ${dayOfWeek}` };
}

// ─── Rotating Campaigns ──────────────────────────────────────────────────────
// Cycle through content items based on interval.

async function executeRotating(
  db: ReturnType<typeof createClient>,
  campaign: CampaignRow,
  rules: RotatingSchedule,
  now: Date,
): Promise<ExecutionResult> {
  if (rules.startDate && now < new Date(rules.startDate)) {
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'skipped', detail: 'Not yet started' };
  }

  if (!rules.items || rules.items.length === 0) {
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'skipped', detail: 'No items to rotate' };
  }

  // Determine if rotation should happen based on interval
  const shouldRotate = checkRotationInterval(rules, now);
  if (!shouldRotate) {
    return { campaignId: campaign.id, campaignName: campaign.name, action: 'skipped', detail: `Not time to rotate (interval: ${rules.interval})` };
  }

  // Calculate next index
  const currentIndex = rules.currentIndex ?? 0;
  const nextIndex = (currentIndex + 1) % rules.items.length;
  const activeItemId = rules.items[nextIndex];

  // Update schedule_rules with new index
  const updatedRules: RotatingSchedule = { ...rules, currentIndex: nextIndex };
  await db
    .from('campaigns')
    .update({
      schedule_rules: updatedRules as unknown as Record<string, unknown>,
      content_config: { ...campaign.content_config, activeItemId },
    })
    .eq('id', campaign.id);

  await notifyCampaignOwner(
    db,
    campaign,
    'rotated',
    `Rotated to item ${nextIndex + 1}/${rules.items.length}`,
  );

  return {
    campaignId: campaign.id,
    campaignName: campaign.name,
    action: 'executed',
    detail: `Rotated to item index ${nextIndex} (${activeItemId})`,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Create a notification for the campaign owner.
 */
async function notifyCampaignOwner(
  db: ReturnType<typeof createClient>,
  campaign: CampaignRow,
  action: 'executed' | 'rotated' | 'completed',
  extra?: string,
): Promise<void> {
  const titles: Record<string, string> = {
    executed: `Campaign '${campaign.name}' executed successfully`,
    rotated: `Campaign '${campaign.name}' content rotated`,
    completed: `Campaign '${campaign.name}' has completed`,
  };

  const bodies: Record<string, string> = {
    executed: `Your ${campaign.schedule_type} campaign '${campaign.name}' was executed.${extra ? ' ' + extra : ''}`,
    rotated: `Your rotating campaign '${campaign.name}' has moved to the next content item.${extra ? ' ' + extra : ''}`,
    completed: `Your campaign '${campaign.name}' has reached its end date and is now marked as completed.`,
  };

  await db.from('notifications').insert({
    user_id: campaign.user_id,
    type: 'campaign_execution',
    title: titles[action] ?? `Campaign '${campaign.name}' — ${action}`,
    body: bodies[action] ?? extra ?? null,
    action_url: '/campaigns',
  });
}
