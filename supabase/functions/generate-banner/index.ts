import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// NOTE: STYLE_MODIFIERS and buildPrompt are duplicated from lib/banners/prompt-builder.ts
// because Deno edge functions cannot import from the app's lib/ directory.
// Keep both copies in sync when modifying.
const STYLE_MODIFIERS: Record<string, string> = {
  professional: 'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

function buildPrompt(userPrompt: string, stylePreset: string, dimensions: string): string {
  const [width, height] = dimensions.split('x');
  const style = STYLE_MODIFIERS[stylePreset] ?? STYLE_MODIFIERS.professional;
  return [
    `Create an email signature banner image (${width}x${height} pixels).`,
    `Theme: ${userPrompt.trim()}.`,
    `Style: ${style}.`,
    'The image should be suitable for an email signature banner.',
    'No text in the image unless specifically requested.',
    'High quality, flat design, web-optimized.',
  ].join(' ');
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
    const openaiKey = Deno.env.get('OPENAI_API_KEY');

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

    const { prompt, stylePreset = 'professional', dimensions = '600x200', signatureId, linkUrl } =
      await req.json();

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return new Response(JSON.stringify({ error: 'Prompt is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (prompt.trim().length > 500) {
      return new Response(JSON.stringify({ error: 'Prompt must be 500 characters or less' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const validDimensions = ['600x200', '600x100', '600x300'];
    const dim = validDimensions.includes(dimensions) ? dimensions : '600x200';

    const validPresets = ['professional', 'creative', 'minimal', 'bold', 'playful'];
    const preset = validPresets.includes(stylePreset) ? stylePreset : 'professional';

    if (signatureId != null && typeof signatureId === 'string') {
      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!UUID_RE.test(signatureId)) {
        return new Response(JSON.stringify({ error: 'Invalid signatureId' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    if (linkUrl != null && typeof linkUrl === 'string') {
      try {
        const parsed = new URL(linkUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          throw new Error('Invalid protocol');
        }
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid linkUrl' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    // Build the optimized prompt
    const fullPrompt = buildPrompt(prompt.trim(), preset, dim);

    let imageUrl: string;

    if (openaiKey) {
      // Call OpenAI DALL-E 3
      // Email banners are always wider than tall; use DALL-E 3's landscape format
      const dalleSize = '1792x1024';

      const openaiRes = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: fullPrompt,
          n: 1,
          size: dalleSize,
          response_format: 'url',
        }),
      });

      if (!openaiRes.ok) {
        const errBody = await openaiRes.text();
        console.error('OpenAI error:', errBody);
        return new Response(JSON.stringify({ error: 'Banner generation failed' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      const openaiData = await openaiRes.json();
      imageUrl = openaiData.data[0].url;
      // TODO: Download and re-upload to R2 via worker. DALL-E URLs expire after ~1 hour.
    } else {
      // No OpenAI key — use a placeholder image for development
      const [w, h] = dim.split('x');
      imageUrl = `https://placehold.co/${w}x${h}/2563EB/FFFFFF?text=Banner+Preview`;
    }

    // Insert banner record
    const { data: banner, error: insertError } = await userClient
      .from('banners')
      .insert({
        prompt: prompt.trim(),
        style_preset: preset,
        image_url: imageUrl,
        dimensions: dim,
        signature_id: signatureId ?? null,
        link_url: linkUrl ?? null,
        alt_text: prompt.trim().slice(0, 100),
        status: 'active',
      })
      .select()
      .single();

    if (insertError || !banner) {
      return new Response(
        JSON.stringify({ error: insertError?.message ?? 'Failed to create banner' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    return new Response(JSON.stringify(banner), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err) {
    console.error('generate-banner error:', err);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
