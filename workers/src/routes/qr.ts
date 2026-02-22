import type { Env } from '../types';

export async function handleQR(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 8 — generate and return QR code
  return new Response('QR generation coming soon', { status: 501 });
}
