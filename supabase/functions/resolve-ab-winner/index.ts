import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const {
      SUPABASE_URL: supabaseUrl,
      SUPABASE_SERVICE_ROLE_KEY: supabaseServiceKey,
      SUPABASE_ANON_KEY: supabaseAnonKey,
    } = getRequiredEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY'] as const);

    // Verify caller is authenticated
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'Invalid request body', code: 'INVALID_BODY' }, 400);
    }

    const { abTestId } = body as { abTestId?: string };

    if (!abTestId || typeof abTestId !== 'string') {
      return json({ error: 'abTestId is required', code: 'MISSING_AB_TEST_ID' }, 400);
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(abTestId)) {
      return json({ error: 'Invalid abTestId format', code: 'INVALID_AB_TEST_ID' }, 400);
    }

    // Tenant isolation: the RPC below runs with the service role and will
    // deactivate the losing banner, so the caller must own this test. The
    // lookup goes through the caller's own client (RLS) and is additionally
    // pinned to user_id, because org members can read org banners without
    // owning them. Unknown and foreign tests are indistinguishable (404).
    const { data: ownedVariants, error: ownershipError } = await userClient
      .from('banners')
      .select('id')
      .eq('ab_test_id', abTestId)
      .eq('user_id', user.id)
      .limit(1);

    if (ownershipError) {
      return json({ error: 'Failed to verify A/B test', code: 'AB_TEST_LOOKUP_FAILED' }, 500);
    }
    if (!ownedVariants || ownedVariants.length === 0) {
      return json({ error: 'A/B test not found', code: 'AB_TEST_NOT_FOUND' }, 404);
    }

    // Use service role client for the RPC call (needs to update banners)
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    const { data, error } = await serviceClient.rpc('resolve_ab_winner', {
      test_id: abTestId,
    });

    if (error) {
      return json({ error: 'Failed to resolve A/B winner', code: 'AB_WINNER_RESOLUTION_FAILED' }, 500);
    }

    return json(data as Record<string, unknown>);
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json(
        {
          error: 'Server configuration error',
          code: 'MISSING_ENV',
          missing: err.keys,
        },
        500
      );
    }
    console.error('resolve-ab-winner error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
