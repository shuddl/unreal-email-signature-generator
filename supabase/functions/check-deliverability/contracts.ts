// Pure request/response parsing for the check-deliverability edge function.
// No Deno/URL imports — this file is imported by Jest contract tests.

export interface DeliverabilityRequest {
  domain: string;
  dkimSelectors: string[];
}

export interface ParseError {
  error: string;
  code: string;
  status: number;
}

// RFC-lite domain validation: labels of alnum/hyphen, at least one dot,
// TLD 2+ chars. Intentionally rejects URLs, emails, ports, and paths so
// the DoH query can never be steered somewhere unexpected.
const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

const DEFAULT_DKIM_SELECTORS = [
  'google',
  'default',
  'selector1',
  'selector2',
  'k1',
  's1',
  's2',
  'mail',
  'dkim',
  'zoho',
  'pm',
  'mandrill',
];

const SELECTOR_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;
const MAX_CUSTOM_SELECTORS = 5;

/**
 * Normalizes free-form user input into a bare registrable domain:
 * strips scheme, path, port, leading www., and the local part of an
 * email address if one was pasted. Returns null when nothing usable
 * remains.
 */
export function normalizeDomain(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let value = input.trim().toLowerCase();
  if (!value) return null;

  // someone@company.com → company.com
  const at = value.lastIndexOf('@');
  if (at !== -1) value = value.slice(at + 1);

  // https://company.com/path → company.com
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  value = value.split('/')[0].split('?')[0].split('#')[0].split(':')[0];
  if (value.startsWith('www.')) value = value.slice(4);
  value = value.replace(/\.$/, '');

  return DOMAIN_RE.test(value) ? value : null;
}

export function parseDeliverabilityRequest(body: unknown): DeliverabilityRequest | ParseError {
  if (body === null || typeof body !== 'object') {
    return { error: 'Request body must be a JSON object', code: 'INVALID_BODY', status: 400 };
  }

  const record = body as Record<string, unknown>;
  const domain = normalizeDomain(record.domain);
  if (!domain) {
    return {
      error: 'Provide a valid domain (e.g. company.com)',
      code: 'INVALID_DOMAIN',
      status: 400,
    };
  }

  const custom: string[] = [];
  if (Array.isArray(record.dkimSelectors)) {
    for (const s of record.dkimSelectors.slice(0, MAX_CUSTOM_SELECTORS)) {
      if (typeof s === 'string' && SELECTOR_RE.test(s.trim())) {
        custom.push(s.trim().toLowerCase());
      }
    }
  }

  const dkimSelectors = [...new Set([...custom, ...DEFAULT_DKIM_SELECTORS])];
  return { domain, dkimSelectors };
}

// ─── DNS answer parsing ─────────────────────────────────────────────────────

/** Shape of one answer row in a DoH (RFC 8484 JSON) response. */
export interface DohAnswer {
  name: string;
  type: number;
  data: string;
}

/** Strips surrounding quotes and joins split TXT strings ("a" "b" → ab). */
export function normalizeTxt(data: string): string {
  return data
    .split(/"\s+"/)
    .map((part) => part.replace(/^"|"$/g, ''))
    .join('')
    .trim();
}

export interface SpfResult {
  found: boolean;
  record: string | null;
  allMechanism: 'hardfail' | 'softfail' | 'neutral' | 'pass-all' | 'missing' | null;
  lookupCount: number;
  multipleRecords: boolean;
}

export function parseSpf(txtRecords: string[]): SpfResult {
  const spf = txtRecords.filter((r) => /^v=spf1(\s|$)/i.test(r));
  if (spf.length === 0) {
    return { found: false, record: null, allMechanism: null, lookupCount: 0, multipleRecords: false };
  }

  const record = spf[0];
  let allMechanism: SpfResult['allMechanism'] = 'missing';
  if (/[-]all\b/.test(record)) allMechanism = 'hardfail';
  else if (/~all\b/.test(record)) allMechanism = 'softfail';
  else if (/\?all\b/.test(record)) allMechanism = 'neutral';
  else if (/\+all\b/.test(record) || /\sall\b/.test(record)) allMechanism = 'pass-all';

  // SPF caps DNS-querying mechanisms at 10 (RFC 7208 §4.6.4).
  const lookupCount = (record.match(/\b(include:|a[\s:]|mx\b|ptr\b|exists:|redirect=)/gi) ?? []).length;

  return {
    found: true,
    record,
    allMechanism,
    lookupCount,
    multipleRecords: spf.length > 1,
  };
}

export interface DmarcResult {
  found: boolean;
  record: string | null;
  policy: 'none' | 'quarantine' | 'reject' | null;
  hasRua: boolean;
  pct: number;
}

export function parseDmarc(txtRecords: string[]): DmarcResult {
  const dmarc = txtRecords.find((r) => /^v=DMARC1(\s*;|$)/i.test(r));
  if (!dmarc) return { found: false, record: null, policy: null, hasRua: false, pct: 100 };

  const policyMatch = dmarc.match(/\bp\s*=\s*(none|quarantine|reject)/i);
  const pctMatch = dmarc.match(/\bpct\s*=\s*(\d{1,3})/i);

  return {
    found: true,
    record: dmarc,
    policy: policyMatch ? (policyMatch[1].toLowerCase() as DmarcResult['policy']) : null,
    hasRua: /\brua\s*=/.test(dmarc),
    pct: pctMatch ? Math.min(100, parseInt(pctMatch[1], 10)) : 100,
  };
}

export interface DkimSelectorResult {
  selector: string;
  found: boolean;
}

export function parseDkim(txtRecords: string[]): boolean {
  return txtRecords.some((r) => /^v=DKIM1(\s*;|$)/i.test(r) || /\bk=rsa\b/i.test(r));
}

export interface MxResult {
  found: boolean;
  hosts: string[];
}

export function parseMx(answers: DohAnswer[]): MxResult {
  // MX data looks like "10 aspmx.l.google.com." — strip priority + trailing dot.
  const hosts = answers
    .filter((a) => a.type === 15)
    .map((a) => a.data.replace(/^\d+\s+/, '').replace(/\.$/, '').toLowerCase())
    .filter(Boolean);
  return { found: hosts.length > 0, hosts };
}
