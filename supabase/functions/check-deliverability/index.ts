import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  parseDeliverabilityRequest,
  normalizeTxt,
  parseSpf,
  parseDmarc,
  parseDkim,
  parseMx,
  type DohAnswer,
  type DkimSelectorResult,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

// Deliverability checker: verifies a sending domain's SPF, DKIM, DMARC,
// MX, and BIMI DNS posture via DNS-over-HTTPS. This is the LEGITIMATE
// half of "mailbox warm-up": authentication correctness plus a gradual
// send-volume ramp (computed client-side in lib/deliverability/ramp.ts).
// We deliberately do NOT offer fake-engagement warm-up networks — they
// violate Gmail/Outlook terms and get sending domains blacklisted.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

const DOH_ENDPOINT = 'https://cloudflare-dns.com/dns-query';
const DOH_TIMEOUT_MS = 5000;

async function dohQuery(name: string, type: 'TXT' | 'MX'): Promise<DohAnswer[]> {
  const url = `${DOH_ENDPOINT}?name=${encodeURIComponent(name)}&type=${type}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { Answer?: DohAnswer[] };
    return body.Answer ?? [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function txtLookup(name: string): Promise<string[]> {
  const answers = await dohQuery(name, 'TXT');
  return answers.filter((a) => a.type === 16).map((a) => normalizeTxt(a.data));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { SUPABASE_URL: supabaseUrl, SUPABASE_ANON_KEY: supabaseAnonKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
    ] as const);

    // Auth-gate so the endpoint can't be used as a free DNS proxy.
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }
    const db = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const parsed = parseDeliverabilityRequest(await req.json().catch(() => null));
    if ('error' in parsed) {
      return json({ error: parsed.error, code: parsed.code }, parsed.status);
    }
    const { domain, dkimSelectors } = parsed;

    // Fan out all DNS lookups concurrently.
    const [rootTxt, dmarcTxt, mxAnswers, bimiTxt, ...dkimResults] = await Promise.all([
      txtLookup(domain),
      txtLookup(`_dmarc.${domain}`),
      dohQuery(domain, 'MX'),
      txtLookup(`default._bimi.${domain}`),
      ...dkimSelectors.map(async (selector): Promise<DkimSelectorResult> => {
        const records = await txtLookup(`${selector}._domainkey.${domain}`);
        return { selector, found: parseDkim(records) };
      }),
    ]);

    const spf = parseSpf(rootTxt);
    const dmarc = parseDmarc(dmarcTxt);
    const mx = parseMx(mxAnswers);
    const dkimFound = dkimResults.filter((r) => r.found).map((r) => r.selector);
    const bimi = bimiTxt.some((r) => /^v=BIMI1(\s*;|$)/i.test(r));

    return json({
      domain,
      checkedAt: new Date().toISOString(),
      mx,
      spf,
      dkim: { found: dkimFound.length > 0, selectors: dkimFound, checked: dkimSelectors },
      dmarc,
      bimi: { found: bimi },
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json({ error: error.message, code: 'MISSING_ENV' }, 500);
    }
    const message = error instanceof Error ? error.message : 'Deliverability check failed';
    return json({ error: message, code: 'INTERNAL_ERROR' }, 500);
  }
});
