import type { Env } from '../types';

export async function handleDynamic(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 8 — render dynamic block as PNG
  return new Response('Dynamic blocks coming soon', { status: 501 });
}
