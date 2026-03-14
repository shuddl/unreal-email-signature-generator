import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildQueueRows, parseEvents } from './contracts.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function error(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>
): Response {
  return json(
    {
      success: false,
      code,
      error: message,
      ...(details ? { details } : {}),
    },
    status
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return error(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader) {
    return error(401, 'UNAUTHORIZED', 'Unauthorized');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return error(
      500,
      'MISSING_ENV',
      'Server configuration error'
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return error(401, 'UNAUTHORIZED', 'Unauthorized');
  }

  let payload: { integrationId?: string; events?: unknown };
  try {
    payload = await req.json();
  } catch {
    return error(400, 'INVALID_JSON', 'Invalid JSON body');
  }

  const integrationId = payload.integrationId;
  if (typeof integrationId !== 'string' || integrationId.trim().length === 0) {
    return error(400, 'MISSING_INTEGRATION_ID', 'integrationId is required');
  }

  const { valid, rejected } = parseEvents(payload.events);
  if (valid.length === 0) {
    return error(400, 'NO_VALID_EVENTS', 'No valid CRM events to sync', { rejected });
  }

  const { data: integration, error: integrationError } = await supabase
    .from('integrations')
    .select('id, provider, is_active')
    .eq('id', integrationId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (integrationError) {
    return error(500, 'INTEGRATION_LOOKUP_FAILED', 'Failed to look up integration');
  }
  if (!integration) {
    return error(404, 'INTEGRATION_NOT_FOUND', 'Integration not found');
  }
  if (!integration.is_active) {
    return error(400, 'INTEGRATION_INACTIVE', 'Integration is inactive');
  }

  const queueRows = buildQueueRows(user.id, integration.id, valid);

  const { data: inserted, error: insertError } = await supabase
    .from('crm_events_queue')
    .insert(queueRows)
    .select('id');

  if (insertError) {
    return error(500, 'QUEUE_INSERT_FAILED', 'Failed to enqueue CRM events');
  }

  return json({
    success: true,
    code: 'SYNC_QUEUED',
    provider: integration.provider,
    queued: inserted?.length ?? queueRows.length,
    rejected,
  });
});
