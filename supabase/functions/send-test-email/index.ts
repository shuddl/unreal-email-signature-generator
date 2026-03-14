import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { parseSignatureRequest } from './contracts.ts';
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

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { SUPABASE_URL: supabaseUrl, SUPABASE_ANON_KEY: supabaseAnonKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
    ] as const);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    // User-scoped client — RLS policies enforce data access
    const db = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const parsedBody = parseSignatureRequest(await req.json().catch(() => null));
    if ('error' in parsedBody) {
      return json({ error: parsedBody.error, code: parsedBody.code }, parsedBody.status);
    }
    const { signatureId } = parsedBody;

    // RLS ensures user can only access their own signatures
    const { data: signature, error: sigError } = await db
      .from('signatures')
      .select('html, name')
      .eq('id', signatureId)
      .single();

    if (sigError || !signature) {
      return json({ error: 'Signature not found', code: 'SIGNATURE_NOT_FOUND' }, 404);
    }

    const { RESEND_API_KEY: resendKey } = getRequiredEnv(['RESEND_API_KEY'] as const);

    // Send test email via Resend API
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: 'Email Siggy <noreply@emailsiggy.com>',
        to: [user.email],
        subject: `Test: ${signature.name ?? 'Your Signature'}`,
        html: signature.html,
      }),
    });

    if (!resendRes.ok) {
      const errBody = await resendRes.text();
      console.error('Resend error:', errBody);
      return json(
        {
          error: 'Failed to send test email',
          code: 'EMAIL_DELIVERY_FAILED',
        },
        502
      );
    }

    return json({
      success: true,
      code: 'TEST_EMAIL_SENT',
      message: `Test email sent to ${user.email}`,
    });
  } catch (error) {
    if (isMissingEnvError(error)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: error.keys }, 500);
    }
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
