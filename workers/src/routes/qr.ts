import type { Env, DynamicBlockRow } from '../types';
import { renderToPng, loadFont } from '../lib/renderer';
import { createQrJsx } from '../renderers/qr';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';
import { jsonError } from '../utils/http';

export async function handleQR(request: Request, id: string, env: Env): Promise<Response> {
  // 1. Check KV cache
  const cacheKey = `qr:${id}`;
  const cached = await env.BLOCK_CONFIGS.get(cacheKey, 'arrayBuffer');
  if (cached) {
    return new Response(cached, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // 2. Look up dynamic block from Supabase
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/dynamic_blocks?id=eq.${encodeURIComponent(id)}&block_type=eq.qr_code&select=id,user_id,signature_id,block_type,config,cache_ttl&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  const rows: DynamicBlockRow[] = await lookupRes.json();
  if (!rows.length) {
    return jsonError(404, 'NOT_FOUND', 'Not Found');
  }

  const block = rows[0];
  const config = block.config as {
    data?: string;
    size?: number;
    foregroundColor?: string;
    backgroundColor?: string;
    errorCorrection?: string;
  };

  if (!config.data) {
    return jsonError(400, 'INVALID_CONFIG', 'Invalid config');
  }

  // 3. Render QR code to PNG
  const font = await loadFont(env.ASSETS);
  const { jsx, width, height } = createQrJsx({
    data: config.data,
    size: config.size ?? 200,
    foregroundColor: config.foregroundColor ?? '#000000',
    backgroundColor: config.backgroundColor ?? '#FFFFFF',
    errorCorrection: config.errorCorrection ?? 'M',
  });

  const png = await renderToPng({
    jsx,
    width,
    height,
    fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
  });

  // 4. Cache rendered PNG in KV
  const ttl = block.cache_ttl ?? 300;
  await env.BLOCK_CONFIGS.put(cacheKey, png, { expirationTtl: ttl });

  // 5. Log analytics event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'qr_scan',
    signatureId: block.signature_id ?? id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // 6. Return PNG response
  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': `public, max-age=${ttl}`,
    },
  });
}
