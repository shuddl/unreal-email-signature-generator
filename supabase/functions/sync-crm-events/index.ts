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

// ─── Security ────────────────────────────────────────────────────────────────

/** Strip characters that could break SOQL string literals. */
function sanitizeEmailForSoql(email: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email.replace(/'/g, ''); // single-quotes break SOQL string delimiters
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface CRMEvent {
  type: 'open' | 'click';
  signatureId: string;
  recipientEmail?: string;
  timestamp: string;
  linkUrl?: string;
}

interface OAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  instanceUrl?: string;
}

// ─── Token Refresh ────────────────────────────────────────────────────────────

async function refreshHubSpotToken(refreshToken: string): Promise<OAuthTokens> {
  const clientId = Deno.env.get('HUBSPOT_CLIENT_ID');
  const clientSecret = Deno.env.get('HUBSPOT_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('HubSpot OAuth credentials not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const res = await fetch('https://api.hubapi.com/oauth/v1/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HubSpot token refresh failed (${res.status}): ${text}`);
  }

  const data = await res.json() as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000).toISOString(),
  };
}

async function refreshSalesforceToken(
  refreshToken: string,
  instanceUrl: string,
): Promise<OAuthTokens> {
  const clientId = Deno.env.get('SALESFORCE_CLIENT_ID');
  const clientSecret = Deno.env.get('SALESFORCE_CLIENT_SECRET');

  if (!clientId || !clientSecret) {
    throw new Error('Salesforce OAuth credentials not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const res = await fetch('https://login.salesforce.com/services/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Salesforce token refresh failed (${res.status}): ${text}`);
  }

  const data = await res.json() as {
    access_token: string;
    instance_url: string;
  };

  // Assumption: Salesforce refresh_token rotates only on specific org settings;
  // keep existing refresh token since the response may not return a new one.
  return {
    accessToken: data.access_token,
    refreshToken,
    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    instanceUrl: data.instance_url ?? instanceUrl,
  };
}

/**
 * Ensures the token is valid. If the access token is within 60 seconds of
 * expiry (or already expired), it refreshes and returns updated tokens.
 * Returns null if tokens are still valid (no refresh needed).
 */
async function ensureFreshTokens(
  provider: 'hubspot' | 'salesforce',
  tokens: OAuthTokens,
): Promise<OAuthTokens | null> {
  const expiresAt = new Date(tokens.expiresAt).getTime();
  const nowWithBuffer = Date.now() + 60_000; // 60-second buffer

  if (expiresAt > nowWithBuffer) {
    return null; // still valid
  }

  console.log(`[sync-crm-events] refreshing ${provider} access token`);

  if (provider === 'hubspot') {
    return refreshHubSpotToken(tokens.refreshToken);
  }

  return refreshSalesforceToken(tokens.refreshToken, tokens.instanceUrl ?? '');
}

// ─── HubSpot Event Sync ───────────────────────────────────────────────────────

async function syncHubSpotEvents(
  accessToken: string,
  events: CRMEvent[],
): Promise<void> {
  const authHeader = `Bearer ${accessToken}`;

  for (const event of events) {
    // Step 1: Look up contact by email (skip if no email provided)
    let contactId: string | null = null;

    if (event.recipientEmail) {
      const searchRes = await fetch(
        'https://api.hubapi.com/crm/v3/objects/contacts/search',
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            filterGroups: [
              {
                filters: [
                  { propertyName: 'email', operator: 'EQ', value: event.recipientEmail },
                ],
              },
            ],
            limit: 1,
          }),
        },
      );

      if (searchRes.ok) {
        const searchData = await searchRes.json() as { results?: { id: string }[] };
        contactId = searchData.results?.[0]?.id ?? null;
      }
    }

    // Step 2: Create engagement note
    const noteBody = event.type === 'open'
      ? `Email signature opened — signature ID: ${event.signatureId}`
      : `Email signature link clicked — signature ID: ${event.signatureId}${event.linkUrl ? ` — URL: ${event.linkUrl}` : ''}`;

    const noteRes = await fetch('https://api.hubapi.com/crm/v3/objects/notes', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          hs_note_body: noteBody,
          hs_timestamp: new Date(event.timestamp).getTime().toString(),
        },
      }),
    });

    if (!noteRes.ok) {
      const errText = await noteRes.text();
      console.error(`[sync-crm-events] HubSpot note creation failed: ${errText}`);
      continue;
    }

    const noteData = await noteRes.json() as { id: string };
    const noteId = noteData.id;

    // Step 3: Associate note with contact if found
    if (contactId && noteId) {
      await fetch(
        `https://api.hubapi.com/crm/v3/objects/notes/${noteId}/associations/contacts/${contactId}/note_to_contact`,
        {
          method: 'PUT',
          headers: { Authorization: authHeader },
        },
      );
    }

    console.log(
      `[sync-crm-events] HubSpot note ${noteId} created for event ${event.type} on sig ${event.signatureId}`,
    );
  }
}

// ─── Salesforce Event Sync ────────────────────────────────────────────────────

async function syncSalesforceEvents(
  accessToken: string,
  instanceUrl: string,
  events: CRMEvent[],
): Promise<void> {
  const baseUrl = `${instanceUrl}/services/data/v58.0`;
  const authHeader = `Bearer ${accessToken}`;

  for (const event of events) {
    // Step 1: Look up contact by email (skip if no email provided)
    let whoId: string | null = null;

    if (event.recipientEmail) {
      const safeEmail = sanitizeEmailForSoql(event.recipientEmail);
      const soql = safeEmail
        ? encodeURIComponent(`SELECT Id FROM Contact WHERE Email = '${safeEmail}' LIMIT 1`)
        : null;
      const queryRes = soql
        ? await fetch(`${baseUrl}/query?q=${soql}`, { headers: { Authorization: authHeader } })
        : null;

      if (queryRes.ok) {
        const queryData = await queryRes.json() as {
          records?: { Id: string }[];
        };
        whoId = queryData.records?.[0]?.Id ?? null;
      }
    }

    // Step 2: Create a Salesforce Task record
    const description = event.type === 'open'
      ? `Email signature opened — signature ID: ${event.signatureId}`
      : `Email signature link clicked — signature ID: ${event.signatureId}${event.linkUrl ? ` — URL: ${event.linkUrl}` : ''}`;

    const activityDate = new Date(event.timestamp).toISOString().split('T')[0]; // YYYY-MM-DD

    const taskBody: Record<string, unknown> = {
      Subject: `Email signature ${event.type}`,
      Description: description,
      ActivityDate: activityDate,
      Status: 'Completed',
      Type: 'Email',
    };

    if (whoId) {
      taskBody.WhoId = whoId;
    }

    const taskRes = await fetch(`${baseUrl}/sobjects/Task/`, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(taskBody),
    });

    if (!taskRes.ok) {
      const errText = await taskRes.text();
      console.error(`[sync-crm-events] Salesforce task creation failed: ${errText}`);
      continue;
    }

    const taskData = await taskRes.json() as { id: string };
    console.log(
      `[sync-crm-events] Salesforce task ${taskData.id} created for event ${event.type} on sig ${event.signatureId}`,
    );
  }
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
    const { integrationId, events } = await req.json() as {
      integrationId: string;
      events: CRMEvent[];
    };

    if (!integrationId || !Array.isArray(events) || events.length === 0) {
      return json({ error: 'Missing or invalid integrationId / events' }, 400);
    }

    // ── Fetch integration (RLS scoped to user) ────────────────────────────
    const { data: integration, error: fetchError } = await userClient
      .from('integrations')
      .select('id, provider, config, status')
      .eq('id', integrationId)
      .single();

    if (fetchError || !integration) {
      return json({ error: 'Integration not found' }, 404);
    }

    const provider = integration.provider as 'hubspot' | 'salesforce';
    const config = (integration.config ?? {}) as Record<string, unknown>;

    if (provider !== 'hubspot' && provider !== 'salesforce') {
      return json({ error: `Event sync not supported for provider: ${provider}` }, 400);
    }

    const oauthTokens = config.oauthTokens as OAuthTokens | undefined;
    if (!oauthTokens) {
      return json({ error: 'No OAuth tokens found — reconnect the integration' }, 400);
    }

    // Filter events to only types the user wants to sync.
    const syncEvents = (config.syncEvents as string[] | undefined) ?? ['open', 'click'];
    const filteredEvents = events.filter((e) => syncEvents.includes(e.type));

    if (filteredEvents.length === 0) {
      return json({ success: true, synced: 0 });
    }

    // ── Token refresh if needed ────────────────────────────────────────────
    const refreshedTokens = await ensureFreshTokens(provider, oauthTokens);
    const activeTokens = refreshedTokens ?? oauthTokens;

    if (refreshedTokens) {
      // Persist new tokens via service role so the next call uses them.
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      await adminClient
        .from('integrations')
        .update({
          config: { ...config, oauthTokens: refreshedTokens },
        })
        .eq('id', integrationId);

      console.log(`[sync-crm-events] ${provider} tokens refreshed for integration ${integrationId}`);
    }

    // ── Sync events to CRM ─────────────────────────────────────────────────
    if (provider === 'hubspot') {
      await syncHubSpotEvents(activeTokens.accessToken, filteredEvents);
    } else {
      const instanceUrl = activeTokens.instanceUrl ?? (config.instanceUrl as string | undefined) ?? '';
      if (!instanceUrl) {
        return json({ error: 'Salesforce instanceUrl not found in config' }, 400);
      }
      await syncSalesforceEvents(activeTokens.accessToken, instanceUrl, filteredEvents);
    }

    // ── Update last_sync_at ────────────────────────────────────────────────
    await userClient
      .from('integrations')
      .update({ last_sync_at: new Date().toISOString(), status: 'active', error_message: null })
      .eq('id', integrationId);

    console.log(
      `[sync-crm-events] synced ${filteredEvents.length} events to ${provider} for integration ${integrationId}`,
    );

    return json({ success: true, synced: filteredEvents.length });
  } catch (err) {
    console.error(`[sync-crm-events] unexpected error: ${(err as Error).message}`);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});
