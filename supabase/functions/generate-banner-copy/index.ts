import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

type CopyStyle = 'urgency' | 'benefit' | 'social_proof' | 'curiosity';

interface CopyVariant {
  headline: string;
  subtext: string;
  cta: string;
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

const STYLE_DESCRIPTIONS: Record<CopyStyle, string> = {
  urgency: 'create urgency and scarcity — time-sensitive, fear of missing out, limited time',
  benefit:
    'emphasize key benefits and value — what the reader gains, outcome-focused, positive transformation',
  social_proof:
    'leverage social proof — trusted by many, proven results, community validation, credibility',
  curiosity: 'spark curiosity — intriguing question, mystery, surprising stat, tease the answer',
};

function buildCopyPrompt(goal: string, audience: string, style: CopyStyle): string {
  const styleDesc = STYLE_DESCRIPTIONS[style];
  return [
    `Generate email banner ad copy for a professional email signature banner.`,
    `Goal: ${goal}`,
    `Target audience: ${audience}`,
    `Copy style: ${styleDesc}`,
    ``,
    `Return ONLY valid JSON with exactly this shape:`,
    `{ "variants": [{ "headline": string, "subtext": string, "cta": string }, ...] }`,
    ``,
    `Rules:`,
    `- Generate exactly 3 variants.`,
    `- Each variant must have a distinct approach or angle.`,
    `- headline: max 8 words, punchy and direct.`,
    `- subtext: max 15 words, supports the headline with detail or proof.`,
    `- cta: max 4 words, action verb first (e.g. "Get Started Free").`,
    `- No emojis, no placeholder text, no markdown — return raw JSON only.`,
  ].join('\n');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const anthropicApiKey = Deno.env.get('ANTHROPIC_API_KEY');

    if (!anthropicApiKey) {
      return new Response(JSON.stringify({ error: 'AI service not configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Verify JWT — user must be authenticated
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Parse and validate request body
    const body: GenerateBannerCopyPayload = await req.json();
    const { bannerId, goal, audience, style } = body;

    if (!bannerId || typeof bannerId !== 'string') {
      return new Response(JSON.stringify({ error: 'bannerId is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!UUID_RE.test(bannerId)) {
      return new Response(JSON.stringify({ error: 'Invalid bannerId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (!goal || typeof goal !== 'string' || goal.trim().length === 0) {
      return new Response(JSON.stringify({ error: 'goal is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (!audience || typeof audience !== 'string' || audience.trim().length === 0) {
      return new Response(JSON.stringify({ error: 'audience is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const validStyles: CopyStyle[] = ['urgency', 'benefit', 'social_proof', 'curiosity'];
    if (!validStyles.includes(style)) {
      return new Response(
        JSON.stringify({ error: 'style must be one of: urgency, benefit, social_proof, curiosity' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Verify the banner exists and belongs to the requesting user (RLS enforces ownership)
    const { data: banner, error: bannerError } = await userClient
      .from('banners')
      .select('id')
      .eq('id', bannerId)
      .maybeSingle();

    if (bannerError || !banner) {
      return new Response(JSON.stringify({ error: 'Banner not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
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
      return new Response(JSON.stringify({ error: 'AI copy generation failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const claudeResp = (await apiResponse.json()) as AnthropicApiResponse;
    const textBlock = claudeResp.content.find((b) => b.type === 'text');

    if (!textBlock?.text) {
      console.error('[generate-banner-copy] Claude returned no text content');
      return new Response(JSON.stringify({ error: 'AI copy generation failed' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Parse JSON from Claude's response
    let variants: CopyVariant[];
    try {
      const parsed = JSON.parse(textBlock.text.trim());
      if (!Array.isArray(parsed.variants) || parsed.variants.length === 0) {
        throw new Error('Invalid variants structure');
      }
      // Validate each variant has required fields
      variants = parsed.variants.slice(0, 3).map((v: Partial<CopyVariant>) => ({
        headline: String(v.headline ?? '').slice(0, 80),
        subtext: String(v.subtext ?? '').slice(0, 150),
        cta: String(v.cta ?? '').slice(0, 40),
      }));
    } catch (parseErr) {
      console.error('[generate-banner-copy] Failed to parse Claude JSON:', parseErr, textBlock.text);
      return new Response(JSON.stringify({ error: 'Failed to parse AI response' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Persist the variants on the banner record
    const { error: updateError } = await userClient
      .from('banners')
      .update({ copy_variants: variants } as any)
      .eq('id', bannerId);

    if (updateError) {
      console.error('[generate-banner-copy] Failed to persist variants:', updateError.message);
      // Still return the variants — the user can try again or apply manually
    }

    console.log(
      `[generate-banner-copy] success: ${variants.length} variants generated for banner ${bannerId}. tokens_in=${claudeResp.usage?.input_tokens ?? 0} tokens_out=${claudeResp.usage?.output_tokens ?? 0}`
    );

    return new Response(JSON.stringify({ variants }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err) {
    console.error('[generate-banner-copy] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
