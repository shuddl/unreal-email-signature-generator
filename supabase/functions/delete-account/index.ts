// delete-account edge function.
//
// Lets an authenticated user permanently delete their account from inside the
// app (Apple App Review requires in-app account deletion for account-creating
// apps). Hard-deletes the auth user with the service role, which cascades every
// owned row (all ownership tables use user_id ... ON DELETE CASCADE), and writes
// a PII-free audit record.
//
// Validation + the audit-record shape live in ./contracts.ts and are jest-tested.
// The service-role admin delete runs only in Deno (validated on deploy).
//
// Deploy caveat: one history column (`changed_by`) references auth.users without
// ON DELETE CASCADE; if a user has such rows, admin.deleteUser can fail with an
// FK error — verify on first deploy and add ON DELETE SET NULL if it surfaces.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';
import { parseDeleteAccountPayload, buildDeletionAuditRecord } from './contracts.ts';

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

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
      SUPABASE_ANON_KEY: supabaseAnonKey,
      SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    } = getRequiredEnv(['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const);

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

    const parsed = parseDeleteAccountPayload(await req.json().catch(() => null));
    if (!parsed.ok) {
      return json({ error: parsed.error, code: parsed.code }, parsed.status);
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const emailHash = user.email ? await sha256Hex(user.email.toLowerCase()) : null;

    // TODO(deploy): if the user authenticated with Apple and APPLE_* secrets are
    // configured, revoke their refresh token here per Apple's deletion guidance.

    // Hard-delete the auth user — cascades all owned rows.
    const { error: deleteError } = await serviceClient.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error('admin.deleteUser failed:', deleteError);
      return json({ error: 'Account deletion failed', code: 'DELETE_FAILED' }, 500);
    }

    // Best-effort audit (the row has no FK to auth.users, so it survives).
    const { error: auditError } = await serviceClient
      .from('account_deletion_audit')
      .insert(buildDeletionAuditRecord({ userId: user.id, emailHash }));
    if (auditError) {
      console.error('account_deletion_audit insert failed (non-fatal):', auditError);
    }

    return json({ deleted: true });
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: err.keys }, 500);
    }
    console.error('delete-account error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
