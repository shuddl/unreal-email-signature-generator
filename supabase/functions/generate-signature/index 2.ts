import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ─── CORS Headers ─────────────────────────────────────────────────────────────

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// ─── Types ────────────────────────────────────────────────────────────────────
//
// Assumptions:
// - SignatureConfig is defined inline here to match lib/html-generator/types.ts
//   since Deno edge functions cannot import from lib/.
// - lineHeight is required in GlobalStyles (added in Phase 3).
// - agentProfile fields are optional; we use them to personalise block content.

interface SignatureBlock {
  id: string;
  type: string;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

interface GlobalStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  linkColor: string;
  maxWidth: number;
}

interface SignatureConfig {
  layout: 'horizontal' | 'vertical' | 'hybrid' | 'two_column' | 'card';
  blocks: SignatureBlock[];
  styles: GlobalStyles;
}

interface AgentProfileFields {
  roleTitle?: string;
  tone?: string;
  primaryOffer?: string;
  brandVoice?: string;
}

interface GeneratePayload {
  brief: string;
  agentProfile?: AgentProfileFields;
}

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
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    // ── Auth verification (user JWT) ────────────────────────────────────────
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { data: { user }, error: authError } = await db.auth.getUser(
      authHeader.replace('Bearer ', ''),
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // ── Parse & validate input ──────────────────────────────────────────────
    const body: GeneratePayload = await req.json();
    const { brief, agentProfile } = body;

    if (!brief || typeof brief !== 'string' || brief.trim().length < 10) {
      return new Response(
        JSON.stringify({ error: 'brief must be at least 10 characters' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    const anthropicApiKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!anthropicApiKey) {
      console.error('[generate-signature] ANTHROPIC_API_KEY not configured');
      return new Response(JSON.stringify({ error: 'AI service not configured' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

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
      return new Response(
        JSON.stringify({ error: 'AI generation failed', detail: `Status ${apiResponse.status}` }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    interface ClaudeResponse {
      content: { type: string; text?: string }[];
      usage?: { input_tokens: number; output_tokens: number };
    }

    const claudeResp = (await apiResponse.json()) as ClaudeResponse;
    const textBlock = claudeResp.content.find((b) => b.type === 'text');

    if (!textBlock || typeof textBlock.text !== 'string') {
      console.error('[generate-signature] Claude returned no text block');
      return new Response(JSON.stringify({ error: 'AI returned an empty response' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // ── Parse & validate the generated config ───────────────────────────────
    let rawText = textBlock.text.trim();

    // Strip markdown code fences if Claude included them despite instructions
    if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }

    let generatedConfig: SignatureConfig;
    try {
      generatedConfig = JSON.parse(rawText) as SignatureConfig;
    } catch (parseErr) {
      console.error(`[generate-signature] Failed to parse Claude JSON: ${parseErr}`);
      return new Response(
        JSON.stringify({ error: 'AI returned invalid JSON — please try again' }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    // Basic structural validation
    if (
      !generatedConfig.layout ||
      !Array.isArray(generatedConfig.blocks) ||
      generatedConfig.blocks.length === 0 ||
      !generatedConfig.styles
    ) {
      console.error('[generate-signature] Generated config missing required fields');
      return new Response(
        JSON.stringify({ error: 'AI returned an incomplete signature — please try again' }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        },
      );
    }

    // Ensure lineHeight exists (defensive default for older schema responses)
    if (!generatedConfig.styles.lineHeight) {
      generatedConfig.styles.lineHeight = 1.4;
    }

    const tokenUsage = claudeResp.usage;
    console.log(
      `[generate-signature] Success for user ${user.id}. blocks=${generatedConfig.blocks.length} layout=${generatedConfig.layout} tokens_in=${tokenUsage?.input_tokens} tokens_out=${tokenUsage?.output_tokens}`,
    );

    return new Response(
      JSON.stringify({
        config: generatedConfig,
        reasoning: `Generated ${generatedConfig.blocks.length} blocks with ${generatedConfig.layout} layout.`,
      }),
      {
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[generate-signature] Internal error: ${message}`);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
