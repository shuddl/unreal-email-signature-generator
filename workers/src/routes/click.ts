import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

interface TrackedLinkRow {
  id: string;
  signature_id: string;
  destination_url: string;
  clicks: number;
}

export async function handleClick(request: Request, shortCode: string, env: Env): Promise<Response> {
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/tracked_links?short_code=eq.${encodeURIComponent(shortCode)}&select=id,signature_id,destination_url,clicks&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  const rows: TrackedLinkRow[] = await lookupRes.json();

  if (!rows.length) {
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://emailsiggy.com' },
    });
  }

  const link = rows[0];
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'click',
    signatureId: link.signature_id,
    linkId: link.id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  });

  fetch(`${env.SUPABASE_URL}/rest/v1/tracked_links?id=eq.${link.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ clicks: link.clicks + 1 }),
  }).catch(() => {});

  return new Response(null, {
    status: 302,
    headers: { Location: link.destination_url },
  });
}
