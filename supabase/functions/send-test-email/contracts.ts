export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface SignatureRequestSuccess {
  signatureId: string;
}

export interface SignatureRequestError {
  error: string;
  code: string;
  status: number;
}

export type SignatureRequestResult = SignatureRequestSuccess | SignatureRequestError;

export function parseSignatureRequest(body: unknown): SignatureRequestResult {
  if (!body || typeof body !== 'object') {
    return {
      error: 'Invalid request body',
      code: 'INVALID_BODY',
      status: 400,
    };
  }

  const signatureId = (body as Record<string, unknown>).signatureId;
  if (typeof signatureId !== 'string' || !UUID_RE.test(signatureId)) {
    return {
      error: 'Invalid signatureId',
      code: 'INVALID_SIGNATURE_ID',
      status: 400,
    };
  }

  return { signatureId };
}
