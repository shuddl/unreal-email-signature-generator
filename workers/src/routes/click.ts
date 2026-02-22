import type { Env } from '../types';

export async function handleClick(request: Request, hash: string, env: Env): Promise<Response> {
  // TODO: Phase 1 — log click event, resolve destination, redirect
  return new Response('Click tracking coming soon', { status: 501 });
}
