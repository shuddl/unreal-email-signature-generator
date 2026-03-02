import type { Env, DynamicBlockRow } from '../types';
import { renderToPng, loadFont } from '../lib/renderer';
import { createCountdownJsx } from '../renderers/countdown';
import { createQrJsx } from '../renderers/qr';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

export async function handleDynamic(request: Request, id: string, env: Env): Promise<Response> {
  // 1. Check KV cache
  const cacheKey = `dyn:${id}`;
  const cached = await env.BLOCK_CONFIGS.get(cacheKey, 'arrayBuffer');
  if (cached) {
    return new Response(cached, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=60',
      },
    });
  }

  // 2. Look up dynamic block from Supabase
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/dynamic_blocks?id=eq.${encodeURIComponent(id)}&select=id,user_id,signature_id,block_type,config,cache_ttl&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    return new Response('Not Found', { status: 404 });
  }

  const rows: DynamicBlockRow[] = await lookupRes.json();
  if (!rows.length) {
    return new Response('Not Found', { status: 404 });
  }

  const block = rows[0];

  // 3. Route by block type
  let jsx: React.ReactElement;
  let width: number;
  let height: number;

  switch (block.block_type) {
    case 'countdown': {
      const config = block.config as {
        targetDate?: string;
        label?: string;
        expiredText?: string;
        backgroundColor?: string;
        textColor?: string;
        accentColor?: string;
        width?: number;
        height?: number;
      };
      if (!config.targetDate) {
        return new Response('Invalid config', { status: 400 });
      }
      const result = createCountdownJsx(config as { targetDate: string } & typeof config);
      jsx = result.jsx;
      width = result.width;
      height = result.height;
      break;
    }
    case 'qr_code': {
      const qrConfig = block.config as {
        data?: string;
        size?: number;
        foregroundColor?: string;
        backgroundColor?: string;
        errorCorrection?: string;
      };
      if (!qrConfig.data) {
        return new Response('Invalid config', { status: 400 });
      }
      const qrResult = createQrJsx({
        data: qrConfig.data,
        size: qrConfig.size ?? 200,
        foregroundColor: qrConfig.foregroundColor ?? '#000000',
        backgroundColor: qrConfig.backgroundColor ?? '#FFFFFF',
        errorCorrection: qrConfig.errorCorrection ?? 'M',
      });
      jsx = qrResult.jsx;
      width = qrResult.width;
      height = qrResult.height;
      break;
    }
    default:
      return new Response(`Block type "${block.block_type}" not yet supported`, { status: 501 });
  }

  // 4. Render to PNG
  const font = await loadFont(env.ASSETS);
  const png = await renderToPng({
    jsx,
    width,
    height,
    fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
  });

  // 5. Cache in KV — countdown uses shorter TTL since content changes every second
  const ttl = block.block_type === 'countdown'
    ? Math.min(block.cache_ttl ?? 60, 60)
    : (block.cache_ttl ?? 300);
  await env.BLOCK_CONFIGS.put(cacheKey, png, { expirationTtl: ttl });

  // 6. Log event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'dynamic_impression',
    signatureId: block.signature_id ?? id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // 7. Return PNG
  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': `public, max-age=${ttl}`,
    },
  });
}
