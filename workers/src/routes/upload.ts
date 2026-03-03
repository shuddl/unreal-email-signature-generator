import type { Env } from '../types';

export async function handleUpload(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const auth = request.headers.get('Authorization');
  if (auth !== `Bearer ${env.UPLOAD_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const filename = request.headers.get('x-filename');
  if (!filename) {
    return new Response(JSON.stringify({ error: 'x-filename header required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const contentType = request.headers.get('Content-Type') ?? 'image/png';
  const body = await request.arrayBuffer();

  await env.ASSETS.put(filename, body, {
    httpMetadata: { contentType },
  });

  return new Response(JSON.stringify({ key: filename }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
