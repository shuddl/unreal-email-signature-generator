// Pure, runtime-agnostic logic for the delete-account edge function so it can be
// unit-tested in jest. index.ts (Deno.serve + service-role admin delete) imports
// from here.

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; code: string; status: number };

export interface DeleteAccountPayload {
  confirm: true;
}

export function parseDeleteAccountPayload(body: unknown): ParseResult<DeleteAccountPayload> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Invalid request body', code: 'INVALID_BODY', status: 400 };
  }
  if ((body as Record<string, unknown>).confirm !== true) {
    return {
      ok: false,
      error: 'Account deletion must be explicitly confirmed',
      code: 'CONFIRMATION_REQUIRED',
      status: 400,
    };
  }
  return { ok: true, value: { confirm: true } };
}

export function buildDeletionAuditRecord(params: {
  userId: string;
  emailHash: string | null;
  requestedVia?: string;
}): Record<string, unknown> {
  return {
    user_id: params.userId,
    email_hash: params.emailHash,
    requested_via: params.requestedVia ?? 'in_app',
    status: 'completed',
    detail: {},
  };
}
