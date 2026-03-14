import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';
import { resolveScheduledBanner } from '../utils/schedule-resolver';
import type { CampaignRow } from '../utils/schedule-resolver';
import { jsonError } from '../utils/http';

interface BannerRow {
  id: string;
  image_url: string;
  is_active: boolean;
  signature_id: string | null;
  ab_variant: string | null;
  ab_test_id: string | null;
}

async function resolveABVariant(env: Env, banner: BannerRow): Promise<BannerRow> {
  if (!banner.ab_test_id) return banner;

  // Fetch all active variants for this A/B test
  const url = `${env.SUPABASE_URL}/rest/v1/banners?ab_test_id=eq.${encodeURIComponent(banner.ab_test_id)}&is_active=eq.true&select=id,image_url,is_active,signature_id,ab_variant,ab_test_id`;
  const res = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!res.ok) return banner;

  const variants: BannerRow[] = await res.json();
  if (variants.length < 2) return banner;

  // 50/50 random split
  const idx = Math.random() < 0.5 ? 0 : 1;
  return variants[idx] ?? banner;
}

export async function handleBanner(request: Request, id: string, env: Env): Promise<Response> {
  // Look up banner by ID
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/banners?id=eq.${encodeURIComponent(id)}&select=id,image_url,is_active,signature_id,ab_variant,ab_test_id&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    console.error(`Banner lookup failed: ${lookupRes.status}`);
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  const rows: BannerRow[] = await lookupRes.json();

  if (!rows.length || !rows[0].is_active) {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  // Resolve A/B variant (returns original banner if not in an A/B test)
  let banner = await resolveABVariant(env, rows[0]);

  // Check for scheduled campaign override
  if (banner.signature_id) {
    try {
      const campUrl = `${env.SUPABASE_URL}/rest/v1/campaigns?target_scope=eq.self&content_type=eq.banner&status=in.(active,scheduled)&select=id,content_type,content_config,schedule_type,schedule_rules,status`;
      const campRes = await fetch(campUrl, {
        headers: {
          apikey: env.SUPABASE_SERVICE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        },
      });
      if (campRes.ok) {
        const campaigns = (await campRes.json()) as CampaignRow[];
        const scheduled = resolveScheduledBanner(campaigns);
        if (scheduled?.bannerId && scheduled.bannerId !== banner.id) {
          // Fetch the scheduled banner
          const schedUrl = `${env.SUPABASE_URL}/rest/v1/banners?id=eq.${encodeURIComponent(scheduled.bannerId)}&is_active=eq.true&select=id,image_url,is_active,signature_id,ab_variant,ab_test_id&limit=1`;
          const schedRes = await fetch(schedUrl, {
            headers: {
              apikey: env.SUPABASE_SERVICE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
            },
          });
          if (schedRes.ok) {
            const schedRows: BannerRow[] = await schedRes.json();
            if (schedRows.length > 0 && schedRows[0].is_active) {
              banner = schedRows[0];
            }
          }
        }
      }
    } catch {
      // Campaign resolution is non-critical — fall through to original banner
    }
  }

  // Log banner_impression event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  // Atomic increment via RPC (mirrors increment_link_clicks pattern)
  fetch(`${env.SUPABASE_URL}/rest/v1/rpc/increment_banner_impressions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
    body: JSON.stringify({ banner_id: banner.id }),
  }).catch(() => {});

  logEvent(env, {
    eventType: 'banner_impression',
    signatureId: banner.signature_id ?? id,
    bannerId: banner.id,
    abVariant: banner.ab_variant ?? undefined,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // Validate image URL protocol to prevent open redirect
  try {
    const imageUrl = new URL(banner.image_url);
    if (imageUrl.protocol !== 'http:' && imageUrl.protocol !== 'https:') {
      return jsonError(404, 'NOT_FOUND', 'Not Found');
    }
  } catch {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  // Redirect to the image URL with caching
  return new Response(null, {
    status: 302,
    headers: {
      Location: banner.image_url,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
