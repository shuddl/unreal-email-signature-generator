export interface TestResult {
  success: boolean;
  message: string;
}

export interface ParseBodyError {
  error: string;
  code: string;
  status: number;
}

export interface ParsedIntegrationId {
  integrationId: string;
}

export type IntegrationProvider =
  | 'slack'
  | 'teams'
  | 'webhook'
  | 'zapier'
  | 'google_analytics'
  | 'linkedin'
  | 'clearbit'
  | 'google_calendar'
  | 'calendly'
  | 'hubspot'
  | 'salesforce'
  | 'pipedrive'
  | 'unknown';

export function parseIntegrationId(body: unknown): ParsedIntegrationId | ParseBodyError {
  if (typeof body !== 'object' || body === null) {
    return {
      error: 'Missing or invalid integrationId',
      code: 'INVALID_INTEGRATION_ID',
      status: 400,
    };
  }

  const integrationId = (body as Record<string, unknown>).integrationId;
  if (typeof integrationId !== 'string' || integrationId.trim().length === 0) {
    return {
      error: 'Missing or invalid integrationId',
      code: 'INVALID_INTEGRATION_ID',
      status: 400,
    };
  }

  return { integrationId: integrationId.trim() };
}

export function normalizeProvider(value: unknown): IntegrationProvider {
  if (typeof value !== 'string') {
    return 'unknown';
  }

  switch (value) {
    case 'slack':
    case 'teams':
    case 'webhook':
    case 'zapier':
    case 'google_analytics':
    case 'linkedin':
    case 'clearbit':
    case 'google_calendar':
    case 'calendly':
    case 'hubspot':
    case 'salesforce':
    case 'pipedrive':
      return value;
    default:
      return 'unknown';
  }
}

export function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException && err.name === 'AbortError'
  ) || (
    typeof err === 'object' &&
      err !== null &&
      'name' in err &&
      (err as { name?: unknown }).name === 'AbortError'
  );
}

export function classifyProviderError(
  err: unknown,
  timeoutMessage: string,
  errorPrefix: string
): string {
  if (isAbortError(err)) {
    return timeoutMessage;
  }

  const message = err instanceof Error ? err.message : String(err);
  return `${errorPrefix}: ${message}`;
}

export function buildIntegrationStatusPatch(
  result: TestResult,
  nowIso = new Date().toISOString()
) {
  if (result.success) {
    return {
      status: 'active',
      error_message: null,
      last_sync_at: nowIso,
    };
  }

  return {
    status: 'error',
    error_message: result.message,
  };
}

export function unsupportedProviderResult(provider: string): TestResult {
  return { success: false, message: `Provider "${provider}" not yet supported for testing` };
}
