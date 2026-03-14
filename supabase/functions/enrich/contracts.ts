export const BLOCKED_DOMAIN_PATTERNS = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '169.254.',
  '10.',
  '172.16.',
  '172.17.',
  '172.18.',
  '172.19.',
  '172.20.',
  '172.21.',
  '172.22.',
  '172.23.',
  '172.24.',
  '172.25.',
  '172.26.',
  '172.27.',
  '172.28.',
  '172.29.',
  '172.30.',
  '172.31.',
  '192.168.',
] as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParseBodyError {
  error: string;
  code: string;
  status: number;
}

export interface ParsedEnrichBody {
  email: string;
  domain: string;
  baseUrl: string;
}

export function isBlockedDomain(domain: string): boolean {
  const normalized = domain.trim().toLowerCase();
  return BLOCKED_DOMAIN_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function sanitizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized)) {
    return null;
  }

  return normalized;
}

export function parseEnrichRequestBody(body: unknown): ParsedEnrichBody | ParseBodyError {
  if (typeof body !== 'object' || body === null) {
    return {
      error: 'Invalid email',
      code: 'INVALID_EMAIL',
      status: 400,
    };
  }

  const email = sanitizeEmail((body as Record<string, unknown>).email);
  if (!email) {
    return {
      error: 'Invalid email',
      code: 'INVALID_EMAIL',
      status: 400,
    };
  }

  const domain = email.split('@')[1].toLowerCase();
  if (isBlockedDomain(domain)) {
    return {
      error: 'Invalid domain',
      code: 'BLOCKED_DOMAIN',
      status: 400,
    };
  }

  return {
    email,
    domain,
    baseUrl: `https://${domain}`,
  };
}

export function isCacheValid(expiresAt: unknown, now = new Date()): boolean {
  if (typeof expiresAt !== 'string') {
    return false;
  }

  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return parsed > now;
}

export function buildCacheExpiryIso(now = new Date(), ttlDays = 30): string {
  return new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
}
