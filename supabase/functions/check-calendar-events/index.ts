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

export interface CalendarEvent {
  id: string;
  name: string;
  startTime: string;
  provider: 'google_calendar' | 'calendly';
}

// ─── Google Calendar ──────────────────────────────────────────────────────────

async function refreshGoogleToken(
  refreshToken: string,
): Promise<{ accessToken: string; expiresAt: string }> {
  const clientId = Deno.env.get('GOOGLE_CLIENT_ID')!;
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET')!;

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
  const cutoff = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const params = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: cutoff.toISOString(),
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

  return (data.items ?? [])
    .filter((e) => e.summary)
    .map((e) => ({
      id: e.id ?? crypto.randomUUID(),
      name: e.summary!,
      startTime: e.start?.dateTime ?? e.start?.date ?? now.toISOString(),
      provider: 'google_calendar' as const,
    }));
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
  const cutoff = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const params = new URLSearchParams({
    user: userUri,
    min_start_time: now.toISOString(),
    max_start_time: cutoff.toISOString(),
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

  return (data.collection ?? [])
    .filter((e) => e.name)
    .map((e) => ({
      id: e.uri ?? crypto.randomUUID(),
      name: e.name!,
      startTime: e.start_time ?? now.toISOString(),
      provider: 'calendly' as const,
    }));
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return json({ error: 'Unauthorized' }, 401);

    // Fetch active calendar integrations for this user
    const { data: integrations } = await (userClient.from as any)('integrations')
      .select('id, provider, config')
      .eq('status', 'active')
      .in('provider', ['google_calendar', 'calendly']);

    if (!integrations || integrations.length === 0) {
      return json({ events: [] });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const allEvents: CalendarEvent[] = [];

    for (const integration of integrations) {
      const config = integration.config as {
        accessToken?: string;
        refreshToken?: string;
        expiresAt?: string;
      };

      if (!config.accessToken) continue;

      try {
        let accessToken = config.accessToken;

        // Refresh Google token if expiring within 60 seconds
        if (
          integration.provider === 'google_calendar' &&
          config.refreshToken &&
          config.expiresAt
        ) {
          const expiresAt = new Date(config.expiresAt);
          if (expiresAt.getTime() - Date.now() < 60_000) {
            const refreshed = await refreshGoogleToken(config.refreshToken);
            accessToken = refreshed.accessToken;
            // Persist refreshed token
            await adminClient
              .from('integrations')
              .update({
                config: {
                  ...config,
                  accessToken: refreshed.accessToken,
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
    console.error(`[check-calendar-events] error: ${(err as Error).message}`);
    return json({ error: 'Internal error' }, 500);
  }
});
