import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';
import {
  buildDigestEmailPayload,
  buildDigestNotification,
  buildDigestStats,
  isAuthorizedServiceInvocation,
  summarizeBatchResults,
  wantsWeeklyDigest,
  type BannerMetric,
  type DigestStats,
  type LinkMetric,
} from './contracts.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

interface SignatureRow {
  id: string;
}

interface BannerRow {
  id: string;
  prompt: string;
  is_active: boolean;
}

interface TrackedLinkRow {
  id: string;
  destination_url: string;
  label: string | null;
}

interface AnalyticsEventRow {
  event_type: 'banner_impression' | 'banner_click' | 'click';
  banner_id: string | null;
  link_id: string | null;
}

interface DigestRecipient {
  userId: string;
  email: string | null;
}

interface BatchRecipientRow {
  id: string;
  email: string | null;
  notification_preferences?: unknown;
}

interface DeliveredDigestResult {
  userId: string;
  status: 'sent' | 'skipped' | 'error';
  detail?: string;
  emailed?: boolean;
  notified?: boolean;
  digest?: DigestStats;
}

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function getDigestWindow(now = new Date()) {
  const until = new Date(now);
  const since = new Date(now);
  since.setDate(since.getDate() - 7);

  return {
    since,
    until,
    period: `${since.toISOString().slice(0, 10)} to ${until.toISOString().slice(0, 10)}`,
  };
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
      SUPABASE_SERVICE_ROLE_KEY: supabaseServiceRoleKey,
    } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
    ] as const);
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const cronSecret = Deno.env.get('CRON_SECRET');
    const authHeader = req.headers.get('authorization');

    if (isAuthorizedServiceInvocation(authHeader, supabaseServiceRoleKey, cronSecret)) {
      const db = createClient(supabaseUrl, supabaseServiceRoleKey);
      return await handleServiceDigest(db, resendKey ?? null);
    }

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

    const result = await deliverDigestForUser(userClient, {
      userId: user.id,
      email: user.email ?? null,
    }, {
      resendKey: resendKey ?? null,
      createNotification: false,
      now: new Date(),
    });

    if (result.status === 'skipped') {
      return json({ success: true, mode: 'user', message: result.detail ?? 'No signatures to report on' });
    }

    if (result.status === 'error' || !result.digest) {
      return json(
        {
          error: result.detail ?? 'Failed to build digest',
          code: 'DIGEST_BUILD_FAILED',
        },
        500,
      );
    }

    return json({
      success: true,
      mode: 'user',
      digest: result.digest,
      emailed: result.emailed ?? false,
      notified: result.notified ?? false,
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json(
        {
          error: 'Server configuration error',
          code: 'MISSING_ENV',
          missing: error.keys,
        },
        500,
      );
    }

    console.error('weekly-digest error:', error);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});

async function handleServiceDigest(
  db: ReturnType<typeof createClient>,
  resendKey: string | null,
): Promise<Response> {
  const { data, error } = await db
    .from('profiles')
    .select('id, email, notification_preferences')
    .not('email', 'is', null);

  if (error) {
    console.error('Failed to load digest recipients:', error);
    return json({ error: 'Failed to load digest recipients', code: 'RECIPIENT_FETCH_FAILED' }, 500);
  }

  const recipients = (data as BatchRecipientRow[] | null ?? []).filter((row) => wantsWeeklyDigest(row.notification_preferences));

  if (recipients.length === 0) {
    return json({ success: true, mode: 'service', processed: 0, sent: 0, skipped: 0, errors: 0, results: [] });
  }

  const results: DeliveredDigestResult[] = [];

  for (const recipient of recipients) {
    try {
      const result = await deliverDigestForUser(db, {
        userId: recipient.id,
        email: recipient.email,
      }, {
        resendKey,
        createNotification: true,
        now: new Date(),
      });
      results.push(result);
    } catch (error) {
      console.error(`weekly-digest failed for user ${recipient.id}:`, error);
      results.push({
        userId: recipient.id,
        status: 'error',
        detail: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  const summary = summarizeBatchResults(results);

  return json({
    success: true,
    mode: 'service',
    processed: recipients.length,
    ...summary,
    results,
  });
}

async function deliverDigestForUser(
  db: ReturnType<typeof createClient>,
  recipient: DigestRecipient,
  options: {
    resendKey: string | null;
    createNotification: boolean;
    now: Date;
  },
): Promise<DeliveredDigestResult> {
  const { since, until, period } = getDigestWindow(options.now);
  const sinceIso = since.toISOString();
  const untilIso = until.toISOString();

  const { data: signatures, error: signaturesError } = await db
    .from('signatures')
    .select('id')
    .eq('user_id', recipient.userId);

  if (signaturesError) {
    throw new Error(`Failed to load signatures: ${signaturesError.message}`);
  }

  const signatureIds = (signatures as SignatureRow[] | null ?? []).map((signature) => signature.id);
  if (signatureIds.length === 0) {
    return {
      userId: recipient.userId,
      status: 'skipped',
      detail: 'No signatures to report on',
      emailed: false,
      notified: false,
    };
  }

  const [{ data: banners, error: bannersError }, { data: trackedLinks, error: linksError }, { data: analyticsEvents, error: analyticsError }] = await Promise.all([
    db.from('banners').select('id, prompt, is_active').in('signature_id', signatureIds),
    db.from('tracked_links').select('id, destination_url, label').in('signature_id', signatureIds),
    db
      .from('analytics_events')
      .select('event_type, banner_id, link_id')
      .in('signature_id', signatureIds)
      .gte('created_at', sinceIso)
      .lte('created_at', untilIso)
      .in('event_type', ['banner_impression', 'banner_click', 'click']),
  ]);

  if (bannersError) {
    throw new Error(`Failed to load banners: ${bannersError.message}`);
  }
  if (linksError) {
    throw new Error(`Failed to load tracked links: ${linksError.message}`);
  }
  if (analyticsError) {
    throw new Error(`Failed to load analytics events: ${analyticsError.message}`);
  }

  const bannerMetrics = aggregateBannerMetrics(
    (banners as BannerRow[] | null) ?? [],
    (analyticsEvents as AnalyticsEventRow[] | null) ?? [],
  );
  const linkMetrics = aggregateLinkMetrics(
    (trackedLinks as TrackedLinkRow[] | null) ?? [],
    (analyticsEvents as AnalyticsEventRow[] | null) ?? [],
  );
  const activeBanners = ((banners as BannerRow[] | null) ?? []).filter((banner) => banner.is_active).length;

  const digest = buildDigestStats({
    period,
    signatureCount: signatureIds.length,
    activeBanners,
    bannerMetrics,
    linkMetrics,
  });

  let notified = false;
  if (options.createNotification) {
    const notification = buildDigestNotification(digest);
    const { error: notificationError } = await db.from('notifications').insert({
      user_id: recipient.userId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      action_url: notification.actionUrl,
    });

    if (notificationError) {
      throw new Error(`Failed to create notification: ${notificationError.message}`);
    }

    notified = true;
  }

  let emailed = false;
  if (options.resendKey && recipient.email) {
    const html = buildDigestHtml(digest);
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.resendKey}`,
      },
      body: JSON.stringify(buildDigestEmailPayload(recipient.email, digest.period, html)),
    });

    if (!resendRes.ok) {
      console.error(`Resend weekly-digest delivery failed for ${recipient.userId}:`, await resendRes.text());
    } else {
      emailed = true;
    }
  }

  return {
    userId: recipient.userId,
    status: 'sent',
    detail: emailed || !recipient.email ? undefined : 'Digest notification created, email delivery skipped or failed',
    emailed,
    notified,
    digest,
  };
}

function aggregateBannerMetrics(banners: BannerRow[], events: AnalyticsEventRow[]): BannerMetric[] {
  const counts = new Map<string, { impressions: number; clicks: number }>();

  for (const event of events) {
    if (!event.banner_id) {
      continue;
    }

    const current = counts.get(event.banner_id) ?? { impressions: 0, clicks: 0 };
    if (event.event_type === 'banner_impression') {
      current.impressions += 1;
    }
    if (event.event_type === 'banner_click') {
      current.clicks += 1;
    }
    counts.set(event.banner_id, current);
  }

  const bannerMap = new Map(banners.map((banner) => [banner.id, banner]));
  const metrics: BannerMetric[] = banners.map((banner) => ({
    prompt: banner.prompt,
    impressions: counts.get(banner.id)?.impressions ?? 0,
    clicks: counts.get(banner.id)?.clicks ?? 0,
  }));

  for (const [bannerId, count] of counts.entries()) {
    if (!bannerMap.has(bannerId)) {
      metrics.push({
        prompt: 'Deleted banner',
        impressions: count.impressions,
        clicks: count.clicks,
      });
    }
  }

  return metrics;
}

function aggregateLinkMetrics(links: TrackedLinkRow[], events: AnalyticsEventRow[]): LinkMetric[] {
  const counts = new Map<string, number>();

  for (const event of events) {
    if (event.event_type !== 'click' || !event.link_id) {
      continue;
    }

    counts.set(event.link_id, (counts.get(event.link_id) ?? 0) + 1);
  }

  const linkMap = new Map(links.map((link) => [link.id, link]));
  const metrics: LinkMetric[] = [];

  for (const [linkId, clicks] of counts.entries()) {
    const link = linkMap.get(linkId);
    metrics.push({
      url: link?.destination_url ?? `deleted-link:${linkId}`,
      label: link?.label ?? null,
      clicks,
    });
  }

  return metrics;
}

function buildDigestHtml(digest: DigestStats): string {
  const bannerRows = digest.topBanners
    .map(
      (banner) =>
        `<tr><td style="padding:6px 12px">${banner.prompt}</td><td style="padding:6px 12px;text-align:right">${banner.impressions}</td><td style="padding:6px 12px;text-align:right">${banner.clicks}</td><td style="padding:6px 12px;text-align:right">${banner.ctr}%</td></tr>`,
    )
    .join('');

  const linkRows = digest.topLinks
    .map(
      (link) =>
        `<tr><td style="padding:6px 12px">${link.label ?? link.url}</td><td style="padding:6px 12px;text-align:right">${link.clicks}</td></tr>`,
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1a1a2e;max-width:600px;margin:0 auto;padding:24px">
  <h1 style="color:#6C63FF;font-size:24px;margin-bottom:4px">Weekly Performance Digest</h1>
  <p style="color:#64748b;margin-top:0">${digest.period}</p>

  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.totalImpressions.toLocaleString()}</div>
        <div style="font-size:13px;color:#64748b">Impressions</div>
      </td>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.totalClicks.toLocaleString()}</div>
        <div style="font-size:13px;color:#64748b">Clicks</div>
      </td>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.overallCtr}%</div>
        <div style="font-size:13px;color:#64748b">CTR</div>
      </td>
    </tr>
  </table>

  <p style="color:#64748b;font-size:14px">${digest.signatureCount} signature${digest.signatureCount === 1 ? '' : 's'} &middot; ${digest.activeBanners} active banner${digest.activeBanners === 1 ? '' : 's'}</p>

  ${
    bannerRows
      ? `
  <h2 style="font-size:18px;margin-top:24px">Top Banners</h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px">
    <tr style="background:#f1f5f9"><th style="padding:6px 12px;text-align:left">Banner</th><th style="padding:6px 12px;text-align:right">Views</th><th style="padding:6px 12px;text-align:right">Clicks</th><th style="padding:6px 12px;text-align:right">CTR</th></tr>
    ${bannerRows}
  </table>`
      : ''
  }

  ${
    linkRows
      ? `
  <h2 style="font-size:18px;margin-top:24px">Top Links</h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px">
    <tr style="background:#f1f5f9"><th style="padding:6px 12px;text-align:left">Link</th><th style="padding:6px 12px;text-align:right">Clicks</th></tr>
    ${linkRows}
  </table>`
      : ''
  }

  <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0">
  <p style="color:#94a3b8;font-size:12px;text-align:center">Email Siggy &middot; Sent automatically based on your automation settings</p>
</body>
</html>`.trim();
}
