import type { Env } from '../types';

export async function handleBanner(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 4 — serve banner image from R2
  return new Response('Banner serving coming soon', { status: 501 });
}
