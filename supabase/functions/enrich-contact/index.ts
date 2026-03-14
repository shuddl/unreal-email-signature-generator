import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildEnrichmentResult,
  normalizeEnrichmentIntegrations,
  parseRecipientEmail,
  toCompanySize,
  type EnrichmentFields,
  type EnrichmentProvider,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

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

interface EnrichmentResult {
  email: string;
  provider: EnrichmentProvider;
  fullName?: string | null;
  title?: string | null;
  company?: string | null;
  companySize?: string | null;
  industry?: string | null;
  linkedinUrl?: string | null;
  avatarUrl?: string | null;
  enrichedAt: string;
}

// ─── LinkedIn enrichment ──────────────────────────────────────────────────────

async function enrichViaLinkedIn(
  email: string,
  apiKey: string,
): Promise<EnrichmentFields> {
  // LinkedIn People API — requires r_emailaddress + r_liteprofile scopes
  const res = await fetch(
    `https://api.linkedin.com/v2/people?q=email&email=${encodeURIComponent(email)}&projection=(id,firstName,lastName,headline,publicProfileUrl)`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Restli-Protocol-Version': '2.0.0',
      },
    },
  );

  if (!res.ok) {
    throw new Error(`LinkedIn enrichment failed (${res.status})`);
  }

  const data = await res.json() as {
    elements?: Array<{
      firstName?: { localized?: Record<string, string> };
      lastName?: { localized?: Record<string, string> };
      headline?: { localized?: Record<string, string> };
      publicProfileUrl?: string;
    }>;
  };

  const person = data.elements?.[0];
  if (!person) return {};

  const firstLocale = (obj?: { localized?: Record<string, string> }) =>
    obj?.localized ? Object.values(obj.localized)[0] : undefined;

  const firstName = firstLocale(person.firstName);
  const lastName = firstLocale(person.lastName);

  return {
    fullName: firstName && lastName ? `${firstName} ${lastName}` : undefined,
    title: firstLocale(person.headline) ?? undefined,
    linkedinUrl: person.publicProfileUrl ?? undefined,
  };
}

// ─── Clearbit enrichment ──────────────────────────────────────────────────────

async function enrichViaClearbit(
  email: string,
  apiKey: string,
): Promise<EnrichmentFields> {
  const credentials = btoa(`${apiKey}:`);
  const res = await fetch(
    `https://person-stream.clearbit.com/v2/combined/find?email=${encodeURIComponent(email)}`,
    {
      headers: { Authorization: `Basic ${credentials}` },
    },
  );

  // 202 = async lookup queued — return empty for now
  if (res.status === 202) return {};
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`Clearbit enrichment failed (${res.status})`);

  const data = await res.json() as {
    person?: {
      name?: { fullName?: string };
      title?: string;
      avatar?: string;
      linkedin?: { handle?: string };
    };
    company?: {
      name?: string;
      metrics?: { employees?: number };
      category?: { industry?: string };
    };
  };

  const personData = data.person;
  const companyData = data.company;

  return {
    fullName: personData?.name?.fullName ?? undefined,
    title: personData?.title ?? undefined,
    avatarUrl: personData?.avatar ?? undefined,
    company: companyData?.name ?? undefined,
    industry: companyData?.category?.industry ?? undefined,
    companySize: toCompanySize(companyData?.metrics?.employees),
    linkedinUrl: personData?.linkedin?.handle
      ? `https://www.linkedin.com/in/${personData.linkedin.handle}`
      : undefined,
  };
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { SUPABASE_URL: supabaseUrl, SUPABASE_ANON_KEY: supabaseAnonKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
    ] as const);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);

    const parsedBody = parseRecipientEmail(await req.json().catch(() => null));
    if ('error' in parsedBody) {
      return json(
        {
          error: parsedBody.error,
          code: parsedBody.code,
        },
        parsedBody.status
      );
    }
    const { recipientEmail } = parsedBody;

    // Fetch active enrichment integrations for this user
    const { data: integrations } = await userClient
      .from('integrations')
      .select('id, provider, config')
      .eq('status', 'active')
      .in('provider', ['linkedin', 'clearbit']);

    const activeIntegrations = normalizeEnrichmentIntegrations(integrations);
    if (activeIntegrations.length === 0) {
      return json(
        {
          error: 'No active enrichment integrations',
          code: 'NO_ACTIVE_ENRICHMENT_INTEGRATIONS',
        },
        404
      );
    }

    const results: EnrichmentResult[] = [];

    for (const integration of activeIntegrations) {
      try {
        let enriched: EnrichmentFields = {};

        if (integration.provider === 'linkedin') {
          enriched = await enrichViaLinkedIn(recipientEmail, integration.apiKey);
        } else if (integration.provider === 'clearbit') {
          enriched = await enrichViaClearbit(recipientEmail, integration.apiKey);
        }

        results.push(buildEnrichmentResult(recipientEmail, integration.provider, enriched));
      } catch (err) {
        console.error(`[enrich-contact] ${integration.provider} failed: ${(err as Error).message}`);
        // Continue to next provider
      }
    }

    if (results.length === 0) {
      return json(
        {
          error: 'All enrichment providers failed or returned no data',
          code: 'ENRICHMENT_PROVIDERS_FAILED',
        },
        422
      );
    }

    return json({ success: true, results });
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: err.keys }, 500);
    }
    console.error(`[enrich-contact] error: ${(err as Error).message}`);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
