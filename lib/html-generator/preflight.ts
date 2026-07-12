// Email-safety preflight validator.
//
// Run on generated signature HTML before install to catch markup that email
// clients block or strip (and obvious XSS vectors). This is a safety net on top
// of the generator's own email-safe rendering — it also guards HTML that came
// from imports, dynamic blocks, or user-supplied URLs.
//
// Intentionally permissive about layout (tables/divs are both fine); it only
// rejects markup that is genuinely unsafe or unsupported in email.

export interface PreflightResult {
  ok: boolean;
  violations: string[];
}

interface Check {
  test: RegExp;
  message: string;
}

const CHECKS: Check[] = [
  { test: /<script[\s/>]/i, message: '<script> tags are not allowed in email signatures' },
  { test: /<style[\s/>]/i, message: '<style> blocks are stripped by many email clients' },
  {
    test: /<link\b[^>]*stylesheet/i,
    message: 'External stylesheets are not supported in email',
  },
  { test: /<iframe[\s/>]/i, message: '<iframe> is blocked by email clients' },
  { test: /<(object|embed)[\s/>]/i, message: '<object>/<embed> are blocked by email clients' },
  { test: /<form[\s/>]/i, message: '<form> elements are blocked by email clients' },
  // An attribute-boundary "on<name>=" only ever means a JS event handler.
  { test: /\son[a-z]+\s*=/i, message: 'Inline JavaScript event handlers are not allowed' },
  {
    test: /(?:href|src)\s*=\s*["']?\s*javascript:/i,
    message: 'javascript: URLs are not allowed',
  },
  // data: is fine for <img src> (e.g. QR codes) but never for a link target.
  { test: /href\s*=\s*["']?\s*data:/i, message: 'data: URLs are not allowed in links' },
];

export function preflightEmailSafety(html: string): PreflightResult {
  const violations: string[] = [];
  for (const check of CHECKS) {
    if (check.test.test(html)) {
      violations.push(check.message);
    }
  }
  return { ok: violations.length === 0, violations };
}
