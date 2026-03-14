import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  ensureLineHeight,
  hasRequiredConfigShape,
  parseGeneratePayload,
  parseGeneratedConfig,
} from './contracts.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

// ─── CORS Headers ─────────────────────────────────────────────────────────────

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

// ─── Types ────────────────────────────────────────────────────────────────────
//
// Assumptions:
// - SignatureConfig is defined inline here to match lib/html-generator/types.ts
//   since Deno edge functions cannot import from lib/.
// - lineHeight is required in GlobalStyles (added in Phase 3).
// - agentProfile fields are optional; we use them to personalise block content.

// ─── System Prompt ────────────────────────────────────────────────────────────
//
// Assumptions:
// - Claude is instructed to return ONLY a JSON object — no markdown fences,
//   no prose. If it returns anything else the response is treated as an error.
// - We always require at minimum: identity, contact, cta_button blocks.
// - Colors default to a professional dark navy/slate palette unless the brief
//   specifies brand colors.
// - The cta_button URL defaults to "#" when no specific URL is mentioned;
//   users can edit it in the signature editor afterward.
// - layout is chosen based on block count: <=3 blocks → 'horizontal',
//   4-5 blocks → 'vertical', >5 blocks → 'two_column'. Claude may override.

const SYSTEM_PROMPT = `You are an expert email signature designer. Your job is to generate a complete, production-ready email signature configuration from a user brief.

You MUST return ONLY a valid JSON object matching this exact TypeScript interface — no markdown, no code fences, no explanation:

{
  "layout": "horizontal" | "vertical" | "hybrid" | "two_column" | "card",
  "blocks": SignatureBlock[],
  "styles": {
    "primaryColor": string,     // hex color
    "secondaryColor": string,   // hex color
    "fontFamily": string,       // e.g. "Arial, Helvetica, sans-serif"
    "fontSize": number,         // 12-16
    "lineHeight": number,       // 1.2-1.6
    "linkColor": string,        // hex color
    "maxWidth": number          // 500-700
  }
}

Each SignatureBlock must have:
{
  "id": string,        // unique snake_case identifier e.g. "identity_1"
  "type": string,      // one of: identity, contact, social, cta_button, divider, disclaimer, announcement
  "enabled": true,
  "order": number,     // 0-based ascending
  "config": object     // block-specific config (see below)
}

Block config shapes:
- identity: { fullName, title?, company?, nameColor?, titleColor?, companyColor? }
- contact: { phone?, email?, website?, layout: "vertical", showIcons: true, iconColor? }
- social: { links: [{platform, url}]?, iconStyle: "outline", iconSize: 20, layout: "row" }
- cta_button: { text, url, backgroundColor?, textColor: "#FFFFFF", borderRadius: 6, paddingX: 20, paddingY: 10 }
- divider: { style: "line", color?, thickness: 1 }
- disclaimer: { text, fontSize: 11, color? }
- announcement: { text, backgroundColor?, textColor?, linkUrl?, linkText? }

RULES:
1. Always include identity, contact, and cta_button blocks at minimum.
2. Extract real data from the brief: name, title, company, phone, email, website, social handles.
3. If a piece of data is not mentioned, omit that field — never use "Your Name", "example@email.com", or other placeholders.
4. For the cta_button, use a meaningful call-to-action from the brief (e.g. "Book a Demo", "Schedule a Call"). Use "#" as the URL if no URL is specified.
5. Choose colors based on the brief's industry/vibe. Default palette: primaryColor "#1E3A5F", secondaryColor "#64748B", linkColor "#2563EB".
6. Choose layout: "horizontal" for ≤3 blocks, "vertical" for 4-5 blocks, "two_column" for 6+ blocks or if the brief mentions rich content.
7. Add a social block only if social platforms are mentioned.
8. Add a divider between main content and footer sections when using vertical or two_column layouts.
9. fontFamily must be a web-safe font stack.
10. All block ids must be unique.`;

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    // ── Auth verification (user JWT) ────────────────────────────────────────
    const { SUPABASE_URL: supabaseUrl, SUPABASE_SERVICE_ROLE_KEY: supabaseKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
    ] as const);
    const db = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const { data: { user }, error: authError } = await db.auth.getUser(
      authHeader.replace('Bearer ', ''),
    );
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    // ── Parse & validate input ──────────────────────────────────────────────
    const parsedPayload = parseGeneratePayload(await req.json().catch(() => null));
    if ('error' in parsedPayload) {
      return json({ error: parsedPayload.error, code: parsedPayload.code }, parsedPayload.status);
    }
    const { brief, agentProfile } = parsedPayload;

    const { ANTHROPIC_API_KEY: anthropicApiKey } = getRequiredEnv(['ANTHROPIC_API_KEY'] as const);

    // ── Build user message (optionally enriched with agent profile) ─────────
    let userMessage = `Generate a complete email signature config for this brief:\n\n${brief.trim()}`;

    if (agentProfile) {
      const profileLines: string[] = [];
      if (agentProfile.roleTitle) profileLines.push(`Role: ${agentProfile.roleTitle}`);
      if (agentProfile.tone) profileLines.push(`Tone: ${agentProfile.tone}`);
      if (agentProfile.primaryOffer) profileLines.push(`Primary offer: ${agentProfile.primaryOffer}`);
      if (agentProfile.brandVoice) profileLines.push(`Brand voice: ${agentProfile.brandVoice}`);
      if (profileLines.length > 0) {
        userMessage += `\n\nAgent profile context:\n${profileLines.join('\n')}`;
      }
    }

    userMessage += '\n\nReturn only valid JSON matching the SignatureConfig schema. No markdown, no code fences.';

    console.log(`[generate-signature] Calling Claude for user ${user.id}, brief length=${brief.length}`);

    // ── Claude API call ─────────────────────────────────────────────────────
    const apiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicApiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2048,
        system: SYSTEM_PROMPT,
        messages: [
          { role: 'user', content: userMessage },
        ],
      }),
    });

    if (!apiResponse.ok) {
      const errText = await apiResponse.text();
      console.error(`[generate-signature] Anthropic API error (${apiResponse.status}): ${errText}`);
      return json({ error: 'AI generation failed', code: 'AI_GENERATION_FAILED' }, 502);
    }

    interface ClaudeResponse {
      content: { type: string; text?: string }[];
      usage?: { input_tokens: number; output_tokens: number };
    }

    const claudeResp = (await apiResponse.json()) as ClaudeResponse;
    const textBlock = claudeResp.content.find((b) => b.type === 'text');

    if (!textBlock || typeof textBlock.text !== 'string') {
      console.error('[generate-signature] Claude returned no text block');
      return json({ error: 'AI returned an empty response', code: 'AI_EMPTY_RESPONSE' }, 502);
    }

    // ── Parse & validate the generated config ───────────────────────────────
    const generatedConfig = parseGeneratedConfig(textBlock.text);
    if (!generatedConfig) {
      console.error('[generate-signature] Failed to parse Claude JSON');
      return new Response(
        JSON.stringify({
          error: 'AI returned invalid JSON — please try again',
          code: 'INVALID_AI_JSON',
        }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    // Basic structural validation
    if (!hasRequiredConfigShape(generatedConfig)) {
      console.error('[generate-signature] Generated config missing required fields');
      return new Response(
        JSON.stringify({
          error: 'AI returned an incomplete signature — please try again',
          code: 'INCOMPLETE_AI_CONFIG',
        }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    const normalizedConfig = ensureLineHeight(generatedConfig);

    const tokenUsage = claudeResp.usage;
    console.log(
      `[generate-signature] Success for user ${user.id}. blocks=${normalizedConfig.blocks.length} layout=${normalizedConfig.layout} tokens_in=${tokenUsage?.input_tokens} tokens_out=${tokenUsage?.output_tokens}`,
    );

    return json(
      {
        config: normalizedConfig,
        reasoning: `Generated ${normalizedConfig.blocks.length} blocks with ${normalizedConfig.layout} layout.`,
      },
      200
    );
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
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[generate-signature] Internal error: ${message}`);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
