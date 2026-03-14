export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EnrichmentProvider = 'linkedin' | 'clearbit';

export interface ParseBodyError {
  error: string;
  code: string;
  status: number;
}

export interface ParsedRecipientEmail {
  recipientEmail: string;
}

export interface EnrichmentFields {
  fullName?: string | null;
  title?: string | null;
  company?: string | null;
  companySize?: string | null;
  industry?: string | null;
  linkedinUrl?: string | null;
  avatarUrl?: string | null;
}

interface IntegrationConfigShape {
  apiKey?: unknown;
  autoEnrich?: unknown;
}

interface IntegrationRowShape {
  provider?: unknown;
  config?: unknown;
}

export interface NormalizedEnrichmentIntegration {
  provider: EnrichmentProvider;
  apiKey: string;
  autoEnrich: boolean;
}

function normalizeProvider(provider: unknown): EnrichmentProvider | null {
  if (provider === 'linkedin' || provider === 'clearbit') {
    return provider;
  }
  return null;
}

export function sanitizeRecipientEmail(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized)) {
    return null;
  }

  return normalized;
}

export function parseRecipientEmail(body: unknown): ParsedRecipientEmail | ParseBodyError {
  if (typeof body !== 'object' || body === null) {
    return {
      error: 'Invalid request body',
      code: 'INVALID_BODY',
      status: 400,
    };
  }

  const recipientEmail = sanitizeRecipientEmail(
    (body as Record<string, unknown>).recipientEmail
  );

  if (!recipientEmail) {
    return {
      error: 'Invalid or missing recipientEmail',
      code: 'INVALID_RECIPIENT_EMAIL',
      status: 400,
    };
  }

  return { recipientEmail };
}

export function normalizeEnrichmentIntegrations(
  rows: unknown
): NormalizedEnrichmentIntegration[] {
  if (!Array.isArray(rows)) {
    return [];
  }

  const normalized: NormalizedEnrichmentIntegration[] = [];

  for (const row of rows) {
    if (typeof row !== 'object' || row === null) {
      continue;
    }

    const shape = row as IntegrationRowShape;
    const provider = normalizeProvider(shape.provider);
    if (!provider) {
      continue;
    }

    const config = (shape.config ?? {}) as IntegrationConfigShape;
    if (typeof config !== 'object' || config === null) {
      continue;
    }

    if (typeof config.apiKey !== 'string' || config.apiKey.trim().length === 0) {
      continue;
    }

    normalized.push({
      provider,
      apiKey: config.apiKey.trim(),
      autoEnrich: config.autoEnrich === true,
    });
  }

  return normalized;
}

export function toCompanySize(employees: unknown): string | undefined {
  if (typeof employees !== 'number' || !Number.isFinite(employees) || employees <= 0) {
    return undefined;
  }

  if (employees < 10) return '1-10';
  if (employees < 50) return '11-50';
  if (employees < 200) return '51-200';
  if (employees < 1000) return '201-1000';
  return '1000+';
}

export function buildEnrichmentResult(
  email: string,
  provider: EnrichmentProvider,
  enriched: EnrichmentFields,
  enrichedAt = new Date().toISOString()
) {
  return {
    email,
    provider,
    enrichedAt,
    ...enriched,
  };
}
