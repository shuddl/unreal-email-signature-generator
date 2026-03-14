import { handlePixel } from './routes/pixel';
import { handleClick } from './routes/click';
import { handleBanner } from './routes/banner';
import { handleDynamic } from './routes/dynamic';
import { handleQR } from './routes/qr';
import { handleUpload } from './routes/upload';
import { handleSignatureLink } from './routes/signature-link';

export type { Env } from './types';
import type { Env } from './types';

function jsonError(status: number, code: string, error: string, missing?: string[]): Response {
  return new Response(
    JSON.stringify({
      error,
      code,
      ...(missing && missing.length > 0 ? { missing } : {}),
    }),
    {
      status,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

function requireEnvValues(env: Env, keys: Array<keyof Env>): Response | null {
  const missing = keys.filter((key) => {
    const value = env[key];
    if (typeof value === 'string') {
      return value.trim().length === 0;
    }
    return value == null;
  });

  if (missing.length > 0) {
    return jsonError(
      500,
      'MISSING_ENV',
      'Worker configuration is incomplete',
      missing.map((key) => String(key))
    );
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Health check
    if (path === '/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // R2 upload (authenticated)
    if (path === '/upload') {
      const envError = requireEnvValues(env, ['UPLOAD_SECRET', 'ASSETS']);
      if (envError) return envError;
      return handleUpload(request, env);
    }

    // Serve R2 assets (public, immutable)
    if (path.startsWith('/assets/')) {
      const envError = requireEnvValues(env, ['ASSETS']);
      if (envError) return envError;
      const key = path.slice('/assets/'.length);
      const obj = await env.ASSETS.get(key);
      if (!obj) return jsonError(404, 'NOT_FOUND', 'Not Found');
      return new Response(obj.body, {
        headers: {
          'Content-Type': obj.httpMetadata?.contentType ?? 'image/png',
          'Content-Disposition': 'inline',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    // Route matching
    const segments = path.split('/').filter(Boolean);
    if (segments.length === 2) {
      const [route, param] = segments;
      const analyticsRouteError = requireEnvValues(env, ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
      const dynamicRouteError = requireEnvValues(env, ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'ASSETS', 'BLOCK_CONFIGS']);
      switch (route) {
        case 'o':
          if (analyticsRouteError) return analyticsRouteError;
          return handlePixel(request, param, env);
        case 'c':
          if (analyticsRouteError) return analyticsRouteError;
          return handleClick(request, param, env);
        case 'b':
          if (analyticsRouteError) return analyticsRouteError;
          return handleBanner(request, param, env);
        case 'dyn':
          if (dynamicRouteError) return dynamicRouteError;
          return handleDynamic(request, param, env);
        case 'qr':
          if (dynamicRouteError) return dynamicRouteError;
          return handleQR(request, param, env);
        case 's':
          if (analyticsRouteError) return analyticsRouteError;
          return handleSignatureLink(request, param, env);
      }
    }

    return jsonError(404, 'NOT_FOUND', 'Not Found');
  },
};
