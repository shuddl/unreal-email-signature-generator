import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';
import {
  abWinnerNotification,
  buildWeeklyReport,
  eligibleAbTests,
  isWeeklyReportDue,
  type AbBanner,
} from './contracts.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

interface AutomationRule {
  id: string;
  rule_type: string;
  config: Record<string, number | undefined>;
  is_active: boolean;
  last_triggered_at: string | null;
}

interface Notification {
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  action_url: string | null;
}

function json(body: Record<string, unknown>, status = 200): Response {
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

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    // Service-role client for cross-table queries
    const db = createClient(supabaseUrl, supabaseServiceKey);

    // Load active automation rules for this user
    const { data: rules } = await userClient
      .from('automation_rules')
      .select('id, rule_type, config, is_active, last_triggered_at')
      .eq('is_active', true);

    if (!rules || rules.length === 0) {
      return json({ evaluated: 0, notifications: 0 });
    }

    // Load user's signatures and banners for evaluation context
    const { data: signatures } = await userClient
      .from('signatures')
      .select('id, name, updated_at');

    const { data: banners } = await userClient
      .from('banners')
      .select(
        'id, user_id, prompt, signature_id, impressions, clicks, is_active, style_preset, ab_test_id, ab_variant'
      );

    const { data: links } = await userClient
      .from('tracked_links')
      .select('id, destination_url, label, signature_id, clicks');

    const notifications: Notification[] = [];
    const triggeredRuleIds: string[] = [];

    for (const rule of rules as AutomationRule[]) {
      // A/B auto-winner: hand each of the caller's own ready tests to the
      // significance resolver. The RPC is service-role only; ownership is
      // enforced by eligibleAbTests, which only returns the caller's tests.
      if (rule.rule_type === 'ab_auto_winner') {
        const testIds = eligibleAbTests(
          (banners ?? []) as AbBanner[],
          user.id,
          rule.config.minImpressions
        );
        let resolved = 0;
        for (const testId of testIds) {
          const { data: verdict } = await db.rpc('resolve_ab_winner', { test_id: testId });
          if ((verdict as { status?: string } | null)?.status === 'resolved') resolved += 1;
        }
        const notice = abWinnerNotification(user.id, resolved);
        if (notice) {
          notifications.push(notice);
          triggeredRuleIds.push(rule.id);
        }
        continue;
      }

      if (rule.rule_type === 'weekly_team_report') {
        if (isWeeklyReportDue(rule.config, new Date(), rule.last_triggered_at)) {
          notifications.push(buildWeeklyReport(user.id, banners ?? [], links ?? []));
          triggeredRuleIds.push(rule.id);
        }
        continue;
      }

      const result = evaluateRule(
        rule,
        user.id,
        signatures ?? [],
        banners ?? [],
        links ?? [],
      );
      if (result) {
        notifications.push(result);
        triggeredRuleIds.push(rule.id);
      }
    }

    // Insert notifications
    if (notifications.length > 0) {
      await db.from('notifications').insert(notifications);
    }

    // Update last_triggered_at for fired rules
    if (triggeredRuleIds.length > 0) {
      await db
        .from('automation_rules')
        .update({ last_triggered_at: new Date().toISOString() })
        .in('id', triggeredRuleIds);
    }

    return json({
      evaluated: rules.length,
      notifications: notifications.length,
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json(
        {
          error: 'Server configuration error',
          code: 'MISSING_ENV',
          missing: error.keys,
        },
        500
      );
    }
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});

// ─── Rule Evaluators ────────────────────────────────────────────────────────

function evaluateRule(
  rule: AutomationRule,
  userId: string,
  signatures: { id: string; name: string; updated_at: string }[],
  banners: {
    id: string;
    prompt: string;
    signature_id: string;
    impressions: number;
    clicks: number;
    is_active: boolean;
    style_preset: string;
  }[],
  links: {
    id: string;
    destination_url: string;
    label: string | null;
    signature_id: string;
    clicks: number;
  }[],
): Notification | null {
  switch (rule.rule_type) {
    case 'low_ctr_alert':
      return evaluateLowCtr(rule, userId, banners);
    case 'high_performer_push':
      return evaluateHighPerformer(rule, userId, banners);
    case 'stale_alert':
      return evaluateStaleSignature(rule, userId, signatures);
    case 'dead_link_alert':
      return evaluateDeadLinks(rule, userId, links);
    case 'seasonal_suggest':
      return evaluateSeasonalSuggest(userId);
    default:
      return null;
  }
}

function evaluateLowCtr(
  rule: AutomationRule,
  userId: string,
  banners: { id: string; prompt: string; impressions: number; clicks: number; is_active: boolean }[],
): Notification | null {
  const minImpressions = rule.config.minImpressions ?? 100;
  const ctrThreshold = rule.config.ctrThreshold ?? 1;

  const lowPerformers = banners.filter((b) => {
    if (!b.is_active || b.impressions < minImpressions) return false;
    const ctr = b.impressions > 0 ? (b.clicks / b.impressions) * 100 : 0;
    return ctr < ctrThreshold;
  });

  if (lowPerformers.length === 0) return null;

  return {
    user_id: userId,
    type: 'low_ctr',
    title: `${lowPerformers.length} banner${lowPerformers.length > 1 ? 's' : ''} below ${ctrThreshold}% CTR`,
    body: `Banner "${lowPerformers[0].prompt.slice(0, 40)}" has low engagement. Consider refreshing the design.`,
    action_url: `/banners`,
  };
}

function evaluateHighPerformer(
  rule: AutomationRule,
  userId: string,
  banners: { id: string; prompt: string; impressions: number; clicks: number; is_active: boolean }[],
): Notification | null {
  const ctrThreshold = rule.config.ctrThreshold ?? 5;

  const highPerformers = banners.filter((b) => {
    if (!b.is_active || b.impressions < 50) return false;
    const ctr = b.impressions > 0 ? (b.clicks / b.impressions) * 100 : 0;
    return ctr >= ctrThreshold;
  });

  if (highPerformers.length === 0) return null;

  const best = highPerformers.reduce((a, b) =>
    b.clicks / b.impressions > a.clicks / a.impressions ? b : a,
  );

  const ctr = Math.round((best.clicks / best.impressions) * 10000) / 100;

  return {
    user_id: userId,
    type: 'high_performer',
    title: `Banner achieving ${ctr}% CTR`,
    body: `"${best.prompt.slice(0, 40)}" is outperforming expectations. Consider promoting it to your team.`,
    action_url: `/banners`,
  };
}

function evaluateStaleSignature(
  rule: AutomationRule,
  userId: string,
  signatures: { id: string; name: string; updated_at: string }[],
): Notification | null {
  const staleDays = rule.config.staleDays ?? 90;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - staleDays);

  const stale = signatures.filter(
    (s) => new Date(s.updated_at) < cutoff,
  );

  if (stale.length === 0) return null;

  return {
    user_id: userId,
    type: 'stale_signature',
    title: `${stale.length} signature${stale.length > 1 ? 's' : ''} not updated in ${staleDays}+ days`,
    body: `"${stale[0].name}" hasn't been refreshed recently. Keep your branding current!`,
    action_url: `/signatures`,
  };
}

function evaluateDeadLinks(
  rule: AutomationRule,
  userId: string,
  links: {
    id: string;
    destination_url: string;
    label: string | null;
    clicks: number;
  }[],
): Notification | null {
  const deadLinks = links.filter((l) => l.clicks === 0);

  if (deadLinks.length === 0) return null;

  return {
    user_id: userId,
    type: 'dead_link',
    title: `${deadLinks.length} link${deadLinks.length > 1 ? 's' : ''} with zero clicks`,
    body: `"${deadLinks[0].label ?? deadLinks[0].destination_url}" has no clicks. Consider updating or removing it.`,
    action_url: `/analytics`,
  };
}

function evaluateSeasonalSuggest(userId: string): Notification | null {
  const now = new Date();
  const month = now.getMonth(); // 0-indexed
  const day = now.getDate();

  // Check if within 2 weeks before major events
  const seasons: { month: number; day: number; name: string }[] = [
    { month: 1, day: 14, name: "Valentine's Day" },
    { month: 2, day: 17, name: "St. Patrick's Day" },
    { month: 4, day: 12, name: "Mother's Day" },
    { month: 5, day: 15, name: "Father's Day" },
    { month: 6, day: 4, name: 'Independence Day' },
    { month: 9, day: 31, name: 'Halloween' },
    { month: 10, day: 28, name: 'Thanksgiving' },
    { month: 11, day: 25, name: 'Christmas' },
    { month: 0, day: 1, name: "New Year's Day" },
  ];

  for (const season of seasons) {
    const eventDate = new Date(now.getFullYear(), season.month, season.day);
    const diffDays = Math.ceil(
      (eventDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays >= 0 && diffDays <= 14) {
      return {
        user_id: userId,
        type: 'seasonal_banner',
        title: `${season.name} is in ${diffDays} days`,
        body: `Create a festive banner for ${season.name} to boost engagement!`,
        action_url: `/banners`,
      };
    }
  }

  return null;
}
