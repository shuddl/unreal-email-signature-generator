import { handlePixel } from './routes/pixel';
import { handleClick } from './routes/click';
import { handleBanner } from './routes/banner';
import { handleDynamic } from './routes/dynamic';
import { handleQR } from './routes/qr';
import { handleUpload } from './routes/upload';
import { handleSignatureLink } from './routes/signature-link';

export type { Env } from './types';
import type { Env } from './types';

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
      return handleUpload(request, env);
    }

    // Serve R2 assets (public, immutable)
    if (path.startsWith('/assets/')) {
      const key = path.slice('/assets/'.length);
      const obj = await env.ASSETS.get(key);
      if (!obj) return new Response('Not Found', { status: 404 });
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
      switch (route) {
        case 'o':
          return handlePixel(request, param, env);
        case 'c':
          return handleClick(request, param, env);
        case 'b':
          return handleBanner(request, param, env);
        case 'dyn':
          return handleDynamic(request, param, env);
        case 'qr':
          return handleQR(request, param, env);
        case 's':
          return handleSignatureLink(request, param, env);
      }
    }

    return new Response('Not Found', { status: 404 });
  },
};
