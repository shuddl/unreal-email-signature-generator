export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AnalyticsSummaryRequest {
  signatureId: string | null;
  days: number;
}

export interface AnalyticsSummaryRequestError {
  error: string;
  code: string;
  status: number;
}

export type AnalyticsSummaryRequestResult =
  | AnalyticsSummaryRequest
  | AnalyticsSummaryRequestError;

function isIntegerWithinRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function parseAnalyticsSummaryRequest(body: unknown): AnalyticsSummaryRequestResult {
  if (!body || typeof body !== 'object') {
    return {
      error: 'Invalid request body',
      code: 'INVALID_BODY',
      status: 400,
    };
  }

  const raw = body as Record<string, unknown>;
  const signatureIdRaw = raw.signatureId;
  let signatureId: string | null = null;

  if (signatureIdRaw != null) {
    if (typeof signatureIdRaw !== 'string' || !UUID_RE.test(signatureIdRaw)) {
      return {
        error: 'Invalid signatureId',
        code: 'INVALID_SIGNATURE_ID',
        status: 400,
      };
    }
    signatureId = signatureIdRaw;
  }

  const daysRaw = raw.days;
  if (daysRaw == null) {
    return { signatureId, days: 30 };
  }

  if (!isIntegerWithinRange(daysRaw, 1, 365)) {
    return {
      error: 'days must be an integer between 1 and 365',
      code: 'INVALID_DAYS_RANGE',
      status: 400,
    };
  }

  return { signatureId, days: daysRaw };
}
