export type OAuthProvider = 'hubspot' | 'salesforce' | 'google_calendar';

export interface ParseBodyError {
  error: string;
  code: string;
  status: number;
}

export interface ParsedOAuthRequest {
  provider: OAuthProvider;
  code: string;
  userId: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  instanceUrl?: string;
}

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return value === 'hubspot' || value === 'salesforce' || value === 'google_calendar';
}

export function parseOAuthRequestBody(body: unknown): ParsedOAuthRequest | ParseBodyError {
  if (typeof body !== 'object' || body === null) {
    return {
      error: 'Missing required fields: provider, code, userId',
      code: 'INVALID_BODY',
      status: 400,
    };
  }

  const provider = (body as Record<string, unknown>).provider;
  const code = (body as Record<string, unknown>).code;
  const userId = (body as Record<string, unknown>).userId;

  if (typeof provider !== 'string' || typeof code !== 'string' || typeof userId !== 'string') {
    return {
      error: 'Missing required fields: provider, code, userId',
      code: 'MISSING_REQUIRED_FIELDS',
      status: 400,
    };
  }

  if (!provider || !code.trim() || !userId.trim()) {
    return {
      error: 'Missing required fields: provider, code, userId',
      code: 'MISSING_REQUIRED_FIELDS',
      status: 400,
    };
  }

  if (!isOAuthProvider(provider)) {
    return {
      error: `Unsupported OAuth provider: ${provider}`,
      code: 'UNSUPPORTED_PROVIDER',
      status: 400,
    };
  }

  return {
    provider,
    code: code.trim(),
    userId: userId.trim(),
  };
}

export function buildUpdatedIntegrationConfig(
  provider: OAuthProvider,
  existingConfig: Record<string, unknown>,
  oauthTokens: OAuthTokens
): Record<string, unknown> {
  if (provider === 'google_calendar') {
    return {
      accessToken: oauthTokens.accessToken,
      refreshToken: oauthTokens.refreshToken,
      expiresAt: oauthTokens.expiresAt,
      calendarId: (existingConfig.calendarId as string | undefined) ?? 'primary',
    };
  }

  return {
    ...existingConfig,
    oauthTokens,
    ...(oauthTokens.instanceUrl ? { instanceUrl: oauthTokens.instanceUrl } : {}),
  };
}

export function buildInsertIntegrationConfig(
  provider: OAuthProvider,
  updatedConfig: Record<string, unknown>
): Record<string, unknown> {
  if (provider === 'google_calendar') {
    return updatedConfig;
  }

  return {
    ...updatedConfig,
    syncEvents: ['open', 'click'],
  };
}
