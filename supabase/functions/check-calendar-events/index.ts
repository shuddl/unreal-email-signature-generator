import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildWindow,
  normalizeCalendarIntegrations,
  normalizeCalendlyItems,
  normalizeGoogleCalendarItems,
  type CalendarEvent,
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

// ─── Google Calendar ──────────────────────────────────────────────────────────

async function refreshGoogleToken(
  refreshToken: string,
): Promise<{ accessToken: string; expiresAt: string }> {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = getRequiredEnv([
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
  ] as const);

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) throw new Error(`Google token refresh failed (${res.status})`);

  const data = await res.json() as { access_token: string; expires_in: number };
  return {
    accessToken: data.access_token,
    expiresAt: new Date(Date.now() + data.expires_in * 1000).toISOString(),
  };
}

async function fetchGoogleCalendarEvents(accessToken: string): Promise<CalendarEvent[]> {
  const now = new Date();
  const { minIso, maxIso } = buildWindow(now);

  const params = new URLSearchParams({
    timeMin: minIso,
    timeMax: maxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '20',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!res.ok) throw new Error(`Google Calendar events fetch failed (${res.status})`);

  const data = await res.json() as {
    items?: Array<{
      id?: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
    }>;
  };

  return normalizeGoogleCalendarItems(data.items, now.toISOString());
}

// ─── Calendly ─────────────────────────────────────────────────────────────────

async function fetchCalendlyEvents(accessToken: string): Promise<CalendarEvent[]> {
  // Get user URI first
  const meRes = await fetch('https://api.calendly.com/users/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!meRes.ok) throw new Error(`Calendly users/me failed (${meRes.status})`);

  const meData = await meRes.json() as { resource?: { uri?: string } };
  const userUri = meData.resource?.uri;
  if (!userUri) throw new Error('Calendly: could not retrieve user URI');

  const now = new Date();
  const { minIso, maxIso } = buildWindow(now);

  const params = new URLSearchParams({
    user: userUri,
    min_start_time: minIso,
    max_start_time: maxIso,
    status: 'active',
    count: '20',
  });

  const res = await fetch(`https://api.calendly.com/scheduled_events?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) throw new Error(`Calendly scheduled_events failed (${res.status})`);

  const data = await res.json() as {
    collection?: Array<{ uri?: string; name?: string; start_time?: string }>;
  };

  return normalizeCalendlyItems(data.collection, now.toISOString());
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const {
      SUPABASE_URL: supabaseUrl,
      SUPABASE_ANON_KEY: supabaseAnonKey,
      SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    } = getRequiredEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);

    // Fetch active calendar integrations for this user
    const { data: integrations } = await userClient
      .from('integrations')
      .select('id, provider, config')
      .eq('status', 'active')
      .in('provider', ['google_calendar', 'calendly']);

    const activeIntegrations = normalizeCalendarIntegrations(integrations);
    if (activeIntegrations.length === 0) {
      return json({ events: [] });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const allEvents: CalendarEvent[] = [];

    for (const integration of activeIntegrations) {
      try {
        let accessToken = integration.accessToken;

        // Refresh Google token if expiring within 60 seconds
        if (
          integration.provider === 'google_calendar' &&
          integration.refreshToken &&
          integration.expiresAt
        ) {
          const expiresAt = new Date(integration.expiresAt);
          if (expiresAt.getTime() - Date.now() < 60_000) {
            const refreshed = await refreshGoogleToken(integration.refreshToken);
            accessToken = refreshed.accessToken;
            // Persist refreshed token
            await adminClient
              .from('integrations')
              .update({
                config: {
                  accessToken: refreshed.accessToken,
                  refreshToken: integration.refreshToken,
                  expiresAt: refreshed.expiresAt,
                },
              })
              .eq('id', integration.id);
          }
        }

        const events =
          integration.provider === 'google_calendar'
            ? await fetchGoogleCalendarEvents(accessToken)
            : await fetchCalendlyEvents(accessToken);

        allEvents.push(...events);
      } catch (err) {
        console.error(
          `[check-calendar-events] ${integration.provider} failed: ${(err as Error).message}`,
        );
        // Continue to next provider — partial results are still useful
      }
    }

    return json({ events: allEvents });
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: err.keys }, 500);
    }
    console.error(`[check-calendar-events] error: ${(err as Error).message}`);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
