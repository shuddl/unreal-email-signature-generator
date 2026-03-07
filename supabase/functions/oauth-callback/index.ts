import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ─── CORS ────────────────────────────────────────────────────────────────────

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// ─── Provider Configs ─────────────────────────────────────────────────────────
// Assumption: client credentials live in Supabase project secrets.
// Set via: supabase secrets set HUBSPOT_CLIENT_ID=... HUBSPOT_CLIENT_SECRET=...

const REDIRECT_URI = 'emailsiggy://oauth-callback';

// ─── HubSpot Token Exchange ───────────────────────────────────────────────────

interface HubSpotTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

async function exchangeHubSpotCode(
  code: string,
): Promise<{ accessToken: string; refreshToken: string; expiresAt: string }> {
  const clientId = Deno.env.get('HUBSPOT_CLIENT_ID');
  const clientSecret = Deno.env.get('HUBSPOT_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('HubSpot OAuth credentials not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
  });

  const res = await fetch('https://api.hubapi.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HubSpot token exchange failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as HubSpotTokenResponse;

  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt,
  };
}

// ─── Salesforce Token Exchange ────────────────────────────────────────────────

interface SalesforceTokenResponse {
  access_token: string;
  refresh_token: string;
  instance_url: string;
  token_type: string;
  issued_at: string;
}

async function exchangeSalesforceCode(
  code: string,
): Promise<{ accessToken: string; refreshToken: string; expiresAt: string; instanceUrl: string }> {
  const clientId = Deno.env.get('SALESFORCE_CLIENT_ID');
  const clientSecret = Deno.env.get('SALESFORCE_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('Salesforce OAuth credentials not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
  });

  const res = await fetch('https://login.salesforce.com/services/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Salesforce token exchange failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as SalesforceTokenResponse;

  // Salesforce access tokens expire after ~2 hours by default.
  // Assumption: treat as 2 hours since the API doesn't return expires_in.
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt,
    instanceUrl: data.instance_url,
  };
}

// ─── Google Calendar Token Exchange ──────────────────────────────────────────

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

async function exchangeGoogleCalendarCode(
  code: string,
): Promise<{ accessToken: string; refreshToken: string; expiresAt: string }> {
  const clientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('Google OAuth credentials not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google token exchange failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as GoogleTokenResponse;

  // refresh_token only returned on first authorization (prompt=consent ensures it)
  if (!data.refresh_token) {
    throw new Error(
      'Google did not return a refresh_token. Re-authorize with prompt=consent.',
    );
  }

  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt,
  };
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // ── Auth: verify the caller's JWT ──────────────────────────────────────
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return json({ error: 'Unauthorized' }, 401);
    }

    // ── Parse request body ────────────────────────────────────────────────
    const { provider, code, userId } = await req.json() as {
      provider: string;
      code: string;
      userId: string;
    };

    if (!provider || !code || !userId) {
      return json({ error: 'Missing required fields: provider, code, userId' }, 400);
    }

    if (provider !== 'hubspot' && provider !== 'salesforce' && provider !== 'google_calendar') {
      return json({ error: `Unsupported OAuth provider: ${provider}` }, 400);
    }

    // Guard: userId in body must match authenticated user.
    if (userId !== user.id) {
      return json({ error: 'User ID mismatch' }, 403);
    }

    // ── Exchange code for tokens ──────────────────────────────────────────
    let oauthTokens: {
      accessToken: string;
      refreshToken: string;
      expiresAt: string;
      instanceUrl?: string;
    };

    if (provider === 'hubspot') {
      oauthTokens = await exchangeHubSpotCode(code);
    } else if (provider === 'salesforce') {
      oauthTokens = await exchangeSalesforceCode(code);
    } else {
      // google_calendar
      oauthTokens = await exchangeGoogleCalendarCode(code);
    }

    console.log(`[oauth-callback] ${provider} token exchange succeeded for user ${user.id}`);

    // ── Upsert integration record via service role (bypasses RLS for write) ─
    // Assumption: one integration record per (user_id, provider) pair.
    // If the user re-authenticates, the existing record is updated.
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Check if an integration already exists for this user+provider.
    const { data: existing } = await adminClient
      .from('integrations')
      .select('id, config')
      .eq('user_id', user.id)
      .eq('provider', provider)
      .maybeSingle();

    // Build provider-appropriate config
    const existingConfig = (existing?.config ?? {}) as Record<string, unknown>;

    // Google Calendar stores tokens as CalendarConfig (accessToken/refreshToken/calendarId)
    // CRM providers store tokens inside oauthTokens nested object
    const updatedConfig = provider === 'google_calendar'
      ? {
          accessToken: oauthTokens.accessToken,
          refreshToken: oauthTokens.refreshToken,
          expiresAt: oauthTokens.expiresAt,
          calendarId: (existingConfig.calendarId as string | undefined) ?? 'primary',
        }
      : {
          ...existingConfig,
          oauthTokens,
          ...(oauthTokens.instanceUrl ? { instanceUrl: oauthTokens.instanceUrl } : {}),
        };

    let integrationId: string;

    if (existing) {
      const { error: updateError } = await adminClient
        .from('integrations')
        .update({ config: updatedConfig, status: 'active', error_message: null })
        .eq('id', existing.id);

      if (updateError) {
        console.error(`[oauth-callback] update failed: ${updateError.message}`);
        return json({ error: 'Failed to save integration' }, 500);
      }

      integrationId = existing.id;
    } else {
      // Default config for new integrations
      const insertConfig = provider === 'google_calendar'
        ? updatedConfig
        : { ...updatedConfig, syncEvents: ['open', 'click'] };

      const { data: inserted, error: insertError } = await adminClient
        .from('integrations')
        .insert({
          user_id: user.id,
          provider,
          config: insertConfig,
          status: 'active',
        })
        .select('id')
        .single();

      if (insertError || !inserted) {
        console.error(`[oauth-callback] insert failed: ${insertError?.message}`);
        return json({ error: 'Failed to create integration' }, 500);
      }

      integrationId = inserted.id;
    }

    console.log(
      `[oauth-callback] ${provider} integration ${integrationId} saved for user ${user.id}`,
    );

    return json({ success: true, integrationId });
  } catch (err) {
    console.error(`[oauth-callback] unexpected error: ${(err as Error).message}`);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});
