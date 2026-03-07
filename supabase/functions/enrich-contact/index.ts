import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
  provider: string;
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
): Promise<Omit<EnrichmentResult, 'email' | 'provider' | 'enrichedAt'>> {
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
): Promise<Omit<EnrichmentResult, 'email' | 'provider' | 'enrichedAt'>> {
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

  const employees = companyData?.metrics?.employees;
  let companySize: string | undefined;
  if (employees) {
    if (employees < 10) companySize = '1-10';
    else if (employees < 50) companySize = '11-50';
    else if (employees < 200) companySize = '51-200';
    else if (employees < 1000) companySize = '201-1000';
    else companySize = '1000+';
  }

  return {
    fullName: personData?.name?.fullName ?? undefined,
    title: personData?.title ?? undefined,
    avatarUrl: personData?.avatar ?? undefined,
    company: companyData?.name ?? undefined,
    industry: companyData?.category?.industry ?? undefined,
    companySize,
    linkedinUrl: personData?.linkedin?.handle
      ? `https://www.linkedin.com/in/${personData.linkedin.handle}`
      : undefined,
  };
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const authHeader = req.headers.get('authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized' }, 401);

    const { recipientEmail } = await req.json() as { recipientEmail?: string };

    if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      return json({ error: 'Invalid or missing recipientEmail' }, 400);
    }

    // Fetch active enrichment integrations for this user
    const { data: integrations } = await (userClient.from as any)('integrations')
      .select('id, provider, config')
      .eq('status', 'active')
      .in('provider', ['linkedin', 'clearbit']);

    if (!integrations || integrations.length === 0) {
      return json({ error: 'No active enrichment integrations' }, 404);
    }

    const results: EnrichmentResult[] = [];

    for (const integration of integrations) {
      const config = integration.config as { apiKey?: string; autoEnrich?: boolean };
      if (!config.apiKey) continue;

      try {
        let enriched: Omit<EnrichmentResult, 'email' | 'provider' | 'enrichedAt'> = {};

        if (integration.provider === 'linkedin') {
          enriched = await enrichViaLinkedIn(recipientEmail, config.apiKey);
        } else if (integration.provider === 'clearbit') {
          enriched = await enrichViaClearbit(recipientEmail, config.apiKey);
        }

        results.push({
          email: recipientEmail,
          provider: integration.provider,
          enrichedAt: new Date().toISOString(),
          ...enriched,
        });
      } catch (err) {
        console.error(`[enrich-contact] ${integration.provider} failed: ${(err as Error).message}`);
        // Continue to next provider
      }
    }

    if (results.length === 0) {
      return json({ error: 'All enrichment providers failed or returned no data' }, 422);
    }

    return json({ success: true, results });
  } catch (err) {
    console.error(`[enrich-contact] error: ${(err as Error).message}`);
    return json({ error: 'Internal error' }, 500);
  }
});
