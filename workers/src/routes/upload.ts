import type { Env } from '../types';
import { jsonError, jsonResponse } from '../utils/http';

export async function handleUpload(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  }

  const auth = request.headers.get('Authorization');
  if (auth !== `Bearer ${env.UPLOAD_SECRET}`) {
    return jsonError(401, 'UNAUTHORIZED', 'Unauthorized');
  }

  const filename = request.headers.get('x-filename');
  if (!filename) {
    return jsonError(400, 'MISSING_FILENAME_HEADER', 'x-filename header required');
  }

  const contentType = request.headers.get('Content-Type') ?? 'image/png';
  const body = await request.arrayBuffer();

  await env.ASSETS.put(filename, body, {
    httpMetadata: { contentType },
  });

  return jsonResponse({ key: filename });
}
