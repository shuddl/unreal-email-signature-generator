import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildCopyPrompt,
  isValidBannerId,
  isValidCopyStyle,
  parseAndNormalizeVariants,
  type CopyStyle,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

// Assumptions:
// - ANTHROPIC_API_KEY is set as a Supabase secret.
// - The banners table has been migrated with copy_headline, copy_subtext, copy_cta, copy_variants.
// - bannerId must already exist in the DB; this function enriches it, it does not create one.
// - The authenticated user must own the banner (enforced via RLS on the user client).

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

interface GenerateBannerCopyPayload {
  bannerId: string;
  goal: string;
  audience: string;
  style: CopyStyle;
}

interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AnthropicApiResponse {
  content: Array<{ type: string; text?: string }>;
  usage?: { input_tokens: number; output_tokens: number };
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
    const { ANTHROPIC_API_KEY: anthropicApiKey } = getRequiredEnv(['ANTHROPIC_API_KEY'] as const);

    // Verify JWT — user must be authenticated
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

    // Parse and validate request body
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'Invalid request body', code: 'INVALID_BODY' }, 400);
    }

    const parsedBody = body as GenerateBannerCopyPayload;
    const { bannerId, goal, audience, style } = parsedBody;

    if (!bannerId || typeof bannerId !== 'string') {
      return json({ error: 'bannerId is required', code: 'MISSING_BANNER_ID' }, 400);
    }

    if (!isValidBannerId(bannerId)) {
      return json({ error: 'Invalid bannerId', code: 'INVALID_BANNER_ID' }, 400);
    }

    if (!goal || typeof goal !== 'string' || goal.trim().length === 0) {
      return json({ error: 'goal is required', code: 'MISSING_GOAL' }, 400);
    }

    if (!audience || typeof audience !== 'string' || audience.trim().length === 0) {
      return json({ error: 'audience is required', code: 'MISSING_AUDIENCE' }, 400);
    }

    if (!isValidCopyStyle(style)) {
      return json(
        { error: 'style must be one of: urgency, benefit, social_proof, curiosity', code: 'INVALID_STYLE' },
        400
      );
    }

    // Verify the banner exists and belongs to the requesting user (RLS enforces ownership)
    const { data: banner, error: bannerError } = await userClient
      .from('banners')
      .select('id')
      .eq('id', bannerId)
      .maybeSingle();

    if (bannerError || !banner) {
      return json({ error: 'Banner not found', code: 'BANNER_NOT_FOUND' }, 404);
    }

    // Build the Claude prompt
    const prompt = buildCopyPrompt(goal.trim(), audience.trim(), style);

    console.log(`[generate-banner-copy] calling Claude for banner ${bannerId}, style=${style}`);

    // Call Claude Haiku
    const messages: AnthropicMessage[] = [{ role: 'user', content: prompt }];

    const apiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicApiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 512,
        messages,
      }),
    });

    if (!apiResponse.ok) {
      const errText = await apiResponse.text();
      console.error(`[generate-banner-copy] Anthropic API error (${apiResponse.status}): ${errText}`);
      return json({ error: 'AI copy generation failed', code: 'AI_GENERATION_FAILED' }, 502);
    }

    const claudeResp = (await apiResponse.json()) as AnthropicApiResponse;
    const textBlock = claudeResp.content.find((b) => b.type === 'text');

    if (!textBlock?.text) {
      console.error('[generate-banner-copy] Claude returned no text content');
      return json({ error: 'AI copy generation failed', code: 'AI_EMPTY_RESPONSE' }, 502);
    }

    // Parse JSON from Claude's response
    let variants;
    try {
      variants = parseAndNormalizeVariants(textBlock.text);
    } catch (parseErr) {
      console.error('[generate-banner-copy] Failed to parse Claude JSON:', parseErr, textBlock.text);
      return json({ error: 'Failed to parse AI response', code: 'AI_INVALID_RESPONSE' }, 502);
    }

    // Persist the variants on the banner record
    const { error: updateError } = await userClient
      .from('banners')
      .update({ copy_variants: variants } as Record<string, unknown>)
      .eq('id', bannerId);

    if (updateError) {
      console.error('[generate-banner-copy] Failed to persist variants:', updateError.message);
      // Still return the variants — the user can try again or apply manually
    }

    console.log(
      `[generate-banner-copy] success: ${variants.length} variants generated for banner ${bannerId}. tokens_in=${claudeResp.usage?.input_tokens ?? 0} tokens_out=${claudeResp.usage?.output_tokens ?? 0}`
    );

    return json({ variants });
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
    console.error('[generate-banner-copy] Unexpected error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
