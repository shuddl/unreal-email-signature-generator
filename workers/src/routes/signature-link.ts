import type { Env } from '../types';
import { jsonError } from '../utils/http';

interface SignatureVariantRow {
  id: string;
  cta_destination_url: string | null;
}

/**
 * GET /s/:slug
 *
 * Looks up a signature_variant by tracking_slug, fires a click log (fire-and-forget),
 * and returns a 302 redirect to the variant's cta_destination_url.
 * Returns 404 if the slug is not found or the variant has no destination URL.
 */
export async function handleSignatureLink(
  request: Request,
  slug: string,
  env: Env
): Promise<Response> {
  // 1. Fetch variant by slug from Supabase REST API (service role)
  const lookupUrl =
    `${env.SUPABASE_URL}/rest/v1/signature_variants` +
    `?tracking_slug=eq.${encodeURIComponent(slug)}` +
    `&select=id,cta_destination_url&limit=1`;

  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    console.error(`signature_variants lookup failed: ${lookupRes.status}`);
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  const rows: SignatureVariantRow[] = await lookupRes.json();

  if (!rows.length) {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  const variant = rows[0];

  if (!variant.cta_destination_url) {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  // 2. Validate destination URL protocol to prevent open redirect
  let destinationUrl: string;
  try {
    const parsed = new URL(variant.cta_destination_url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return jsonError(400, 'INVALID_DESTINATION', 'Invalid destination');
    }
    destinationUrl = parsed.href;
  } catch {
    return jsonError(400, 'INVALID_DESTINATION', 'Invalid destination');
  }

  // 3. Log click (fire-and-forget — do not await)
  const ua = request.headers.get('User-Agent') ?? '';
  const deviceType = ua.toLowerCase().includes('mobile') ? 'mobile' : 'desktop';
  const referrer = request.headers.get('Referer') ?? null;

  const clickPayload = JSON.stringify({
    variant_id: variant.id,
    tracking_slug: slug,
    referrer,
    device_type: deviceType,
  });

  fetch(`${env.SUPABASE_URL}/rest/v1/signature_clicks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      Prefer: 'return=minimal',
    },
    body: clickPayload,
  }).catch(() => {
    // Swallow — click logging must never block the redirect
  });

  // 4. Redirect
  return new Response(null, {
    status: 302,
    headers: { Location: destinationUrl },
  });
}
