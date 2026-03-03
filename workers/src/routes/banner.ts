import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

interface BannerRow {
  id: string;
  image_url: string;
  is_active: boolean;
  signature_id: string | null;
}

export async function handleBanner(request: Request, id: string, env: Env): Promise<Response> {
  // Look up banner by ID
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/banners?id=eq.${encodeURIComponent(id)}&select=id,image_url,is_active,signature_id&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    console.error(`Banner lookup failed: ${lookupRes.status}`);
    return new Response('Not Found', { status: 404 });
  }

  const rows: BannerRow[] = await lookupRes.json();

  if (!rows.length || !rows[0].is_active) {
    return new Response('Not Found', { status: 404 });
  }

  const banner = rows[0];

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
      return new Response('Not Found', { status: 404 });
    }
  } catch {
    return new Response('Not Found', { status: 404 });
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
