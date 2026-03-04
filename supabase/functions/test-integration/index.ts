import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

const TIMEOUT_MS = 10_000;

// ─── Helpers ────────────────────────────────────────────────────────────────

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

/** Fetch with an AbortController timeout. */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ─── Provider Testers ───────────────────────────────────────────────────────

interface TestResult {
  success: boolean;
  message: string;
}

async function testSlack(config: Record<string, unknown>): Promise<TestResult> {
  const webhookUrl = config.webhookUrl as string | undefined;
  if (!webhookUrl) {
    return { success: false, message: 'Missing webhookUrl in config' };
  }

  try {
    const res = await fetchWithTimeout(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '\u2705 Email Siggy integration test \u2014 connection successful!',
      }),
    });

    if (res.ok) {
      return { success: true, message: 'Slack webhook responded successfully' };
    }
    const body = await res.text();
    return { success: false, message: `Slack returned ${res.status}: ${body}` };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, message: 'Slack webhook timed out after 10 seconds' };
    }
    return { success: false, message: `Slack error: ${(err as Error).message}` };
  }
}

async function testTeams(config: Record<string, unknown>): Promise<TestResult> {
  const webhookUrl = config.webhookUrl as string | undefined;
  if (!webhookUrl) {
    return { success: false, message: 'Missing webhookUrl in config' };
  }

  try {
    const res = await fetchWithTimeout(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: '\u2705 Email Siggy integration test \u2014 connection successful!',
      }),
    });

    if (res.ok) {
      return { success: true, message: 'Teams webhook responded successfully' };
    }
    const body = await res.text();
    return { success: false, message: `Teams returned ${res.status}: ${body}` };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, message: 'Teams webhook timed out after 10 seconds' };
    }
    return { success: false, message: `Teams error: ${(err as Error).message}` };
  }
}

async function testWebhook(config: Record<string, unknown>): Promise<TestResult> {
  const url = config.url as string | undefined;
  if (!url) {
    return { success: false, message: 'Missing url in config' };
  }

  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'integration_test',
        source: 'email-siggy',
        timestamp: new Date().toISOString(),
      }),
    });

    if (res.ok) {
      return { success: true, message: 'Webhook responded successfully' };
    }
    const body = await res.text();
    return { success: false, message: `Webhook returned ${res.status}: ${body}` };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, message: 'Webhook timed out after 10 seconds' };
    }
    return { success: false, message: `Webhook error: ${(err as Error).message}` };
  }
}

async function testZapier(config: Record<string, unknown>): Promise<TestResult> {
  // Zapier uses a webhook URL, same as generic webhook
  const url = (config.url ?? config.webhookUrl) as string | undefined;
  if (!url) {
    return { success: false, message: 'Missing url/webhookUrl in config' };
  }

  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'integration_test',
        source: 'email-siggy',
        timestamp: new Date().toISOString(),
      }),
    });

    if (res.ok) {
      return { success: true, message: 'Zapier webhook responded successfully' };
    }
    const body = await res.text();
    return { success: false, message: `Zapier returned ${res.status}: ${body}` };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { success: false, message: 'Zapier webhook timed out after 10 seconds' };
    }
    return { success: false, message: `Zapier error: ${(err as Error).message}` };
  }
}

function testGoogleAnalytics(_config: Record<string, unknown>): TestResult {
  // GA4 — validate measurement ID format, but there's no real GA integration here
  // so we treat it as "not yet supported"
  return { success: false, message: 'Provider not yet supported for testing' };
}

function unsupportedProvider(provider: string): TestResult {
  return { success: false, message: `Provider "${provider}" not yet supported for testing` };
}

// ─── Main Handler ───────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // ── Auth ──────────────────────────────────────────────────────────────
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized' }, 401);
    }

    // ── Parse body ────────────────────────────────────────────────────────
    const { integrationId } = await req.json();
    if (!integrationId || typeof integrationId !== 'string') {
      return json({ error: 'Missing or invalid integrationId' }, 400);
    }

    // ── Fetch integration record (RLS scoped to user) ─────────────────────
    const { data: integration, error: fetchError } = await userClient
      .from('integrations')
      .select('id, provider, config, status')
      .eq('id', integrationId)
      .single();

    if (fetchError || !integration) {
      return json({ error: 'Integration not found' }, 404);
    }

    const provider = integration.provider as string;
    const config = (integration.config ?? {}) as Record<string, unknown>;

    // ── Test connection based on provider ─────────────────────────────────
    let result: TestResult;

    switch (provider) {
      case 'slack':
        result = await testSlack(config);
        break;
      case 'teams':
        result = await testTeams(config);
        break;
      case 'webhook':
        result = await testWebhook(config);
        break;
      case 'zapier':
        result = await testZapier(config);
        break;
      case 'google_analytics':
        result = testGoogleAnalytics(config);
        break;
      // CRM, calendar, enrichment providers — not yet testable
      case 'hubspot':
      case 'salesforce':
      case 'pipedrive':
      case 'google_calendar':
      case 'calendly':
      case 'linkedin':
      case 'clearbit':
      default:
        result = unsupportedProvider(provider);
        break;
    }

    // ── Update integration status in DB ───────────────────────────────────
    if (result.success) {
      await userClient
        .from('integrations')
        .update({
          status: 'active',
          error_message: null,
          last_sync_at: new Date().toISOString(),
        })
        .eq('id', integrationId);
    } else {
      await userClient
        .from('integrations')
        .update({
          status: 'error',
          error_message: result.message,
        })
        .eq('id', integrationId);
    }

    // ── Response (matches what the store reads) ───────────────────────────
    if (result.success) {
      return json({ success: true, message: result.message });
    }
    return json({ success: false, error: result.message, message: result.message });
  } catch {
    return json({ error: 'Internal error' }, 500);
  }
});
