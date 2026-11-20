// animate-logo edge function.
//
// Generates an email-safe animated logo: an AI-generated (or supplied) still is
// animated into a small GIF, and a static PNG fallback + first-frame are kept
// for Outlook/MSO and clients that only show the first frame. The asset is
// uploaded to R2 and recorded in public.animated_assets.
//
// The decision logic (input validation, email-safe constraints, prompt + record
// building) lives in ./contracts.ts and is unit-tested in jest. The Gemini call,
// imagescript GIF encoding, and R2 upload run only in Deno and are validated on
// first deploy — they cannot be exercised from jest.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { decode, Frame, GIF, Image } from 'https://deno.land/x/imagescript@1.2.17/mod.ts';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';
import {
  parseAnimateLogoPayload,
  enforceEmailSafeGif,
  emailSafeStillMime,
  buildAnimateLogoPrompt,
  buildAnimatedAssetRecord,
  EMAIL_SAFE_LIMITS,
  type AnimationPreset,
} from './contracts.ts';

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

const FRAME_COUNT = 12;
const FRAME_DELAY_MS = 120;

/** Applies the preset effect to a frame at normalized time t (0..1). */
function applyEffect(frame: Image, preset: AnimationPreset, t: number): void {
  switch (preset) {
    case 'fade':
      frame.opacity(0.35 + 0.65 * t);
      break;
    case 'pulse':
      frame.brightness(0.9 + 0.15 * Math.sin(t * Math.PI * 2));
      break;
    case 'reveal':
      frame.opacity(t < 0.1 ? 0.1 : t);
      break;
    case 'shimmer':
    default:
      frame.brightness(1 + 0.18 * Math.sin(t * Math.PI));
      break;
  }
}

/** Builds an animated GIF from a base still using the chosen preset. */
async function encodeAnimatedGif(
  base: Image,
  preset: AnimationPreset
): Promise<{ bytes: Uint8Array; frameCount: number; durationMs: number }> {
  const frames: Frame[] = [];
  for (let i = 0; i < FRAME_COUNT; i++) {
    const t = FRAME_COUNT === 1 ? 1 : i / (FRAME_COUNT - 1);
    const frame = Frame.from(base.clone(), FRAME_DELAY_MS);
    applyEffect(frame, preset, t);
    frames.push(frame);
  }
  const gif = new GIF(frames);
  const bytes = await gif.encode();
  return { bytes, frameCount: FRAME_COUNT, durationMs: FRAME_COUNT * FRAME_DELAY_MS };
}

async function uploadToR2(
  workerBaseUrl: string,
  uploadSecret: string,
  filename: string,
  mime: string,
  bytes: Uint8Array
): Promise<boolean> {
  const res = await fetch(`${workerBaseUrl}/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${uploadSecret}`,
      'Content-Type': mime,
      'x-filename': filename,
    },
    body: bytes,
  });
  if (!res.ok) {
    console.error('R2 upload failed:', await res.text());
  }
  return res.ok;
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
    const {
      GEMINI_API_KEY: geminiKey,
      WORKER_BASE_URL: workerBaseUrl,
      UPLOAD_SECRET: uploadSecret,
    } = getRequiredEnv(['GEMINI_API_KEY', 'WORKER_BASE_URL', 'UPLOAD_SECRET'] as const);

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
    const parsed = parseAnimateLogoPayload(body);
    if (!parsed.ok) {
      return json({ error: parsed.error, code: parsed.code }, parsed.status);
    }
    const payload = parsed.value;

    // 1. Obtain the base still: either the user-supplied source image or a fresh
    //    AI generation from the prompt.
    let stillBytes: Uint8Array;
    let stillMime = 'image/png';
    if (payload.sourceImageUrl) {
      const srcRes = await fetch(payload.sourceImageUrl);
      if (!srcRes.ok) {
        return json({ error: 'Could not fetch source image', code: 'SOURCE_FETCH_FAILED' }, 400);
      }
      stillMime = emailSafeStillMime(srcRes.headers.get('content-type') ?? 'image/png');
      stillBytes = new Uint8Array(await srcRes.arrayBuffer());
    } else {
      const fullPrompt = buildAnimateLogoPrompt({
        prompt: payload.prompt ?? '',
        animationPreset: payload.animationPreset,
        width: payload.width,
        height: payload.height,
      });
      const geminiRes = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro-image-preview:generateContent',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: fullPrompt }] }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { imageSize: '1K' } },
          }),
        }
      );
      if (!geminiRes.ok) {
        console.error('Gemini error:', await geminiRes.text());
        return json({ error: 'Logo generation failed', code: 'AI_GENERATION_FAILED' }, 502);
      }
      const data = await geminiRes.json();
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find(
        (p: { inline_data?: { data: string; mime_type: string } }) => p.inline_data?.data
      );
      if (!imagePart?.inline_data) {
        return json({ error: 'Logo generation failed', code: 'AI_EMPTY_RESPONSE' }, 502);
      }
      stillMime = emailSafeStillMime(imagePart.inline_data.mime_type);
      stillBytes = Uint8Array.from(atob(imagePart.inline_data.data), (c) => c.charCodeAt(0));
    }

    // 2. Decode + resize to the email-safe target, then build the animated GIF.
    const base = await decode(stillBytes);
    if (!(base instanceof Image)) {
      return json({ error: 'Unsupported source media', code: 'UNSUPPORTED_MEDIA' }, 422);
    }
    base.resize(payload.width, payload.height);

    const { bytes: gifBytes, frameCount, durationMs } = await encodeAnimatedGif(
      base,
      payload.animationPreset
    );

    // 3. Enforce email-safe constraints before persisting.
    const safe = enforceEmailSafeGif({
      byteSize: gifBytes.byteLength,
      frameCount,
      width: payload.width,
      height: payload.height,
      mimeType: 'image/gif',
    });
    if (!safe.ok) {
      return json({ error: safe.error, code: safe.code }, safe.status);
    }

    // 4. Upload the GIF + the static still (also used as the first frame) to R2.
    const id = crypto.randomUUID();
    const stillExt = stillMime === 'image/jpeg' ? 'jpg' : 'png';
    const gifName = `logos/${id}.gif`;
    const stillName = `logos/${id}.${stillExt}`;

    const gifOk = await uploadToR2(workerBaseUrl, uploadSecret, gifName, 'image/gif', gifBytes);
    const stillOk = await uploadToR2(
      workerBaseUrl,
      uploadSecret,
      stillName,
      stillMime,
      await base.encode()
    );
    if (!gifOk || !stillOk) {
      return json({ error: 'Asset upload failed', code: 'ASSET_UPLOAD_FAILED' }, 502);
    }

    const animatedGifUrl = `${workerBaseUrl}/assets/${gifName}`;
    const staticFallbackUrl = `${workerBaseUrl}/assets/${stillName}`;

    // 5. Record the asset.
    const record = buildAnimatedAssetRecord({
      userId: user.id,
      sourceImageUrl: payload.sourceImageUrl ?? null,
      animatedGifUrl,
      staticFallbackUrl,
      firstFrameUrl: staticFallbackUrl,
      width: payload.width,
      height: payload.height,
      byteSize: gifBytes.byteLength,
      frameCount,
      durationMs,
      provider: payload.sourceImageUrl ? 'upload' : 'gemini',
    });

    const { data: asset, error: insertError } = await userClient
      .from('animated_assets')
      .insert(record)
      .select()
      .single();
    if (insertError || !asset) {
      console.error('animated_assets insert failed:', insertError);
      return json({ error: 'Failed to record asset', code: 'ASSET_CREATE_FAILED' }, 500);
    }

    return json({
      assetId: (asset as { id: string }).id,
      animatedImageUrl: animatedGifUrl,
      staticFallbackUrl,
      firstFrameUrl: staticFallbackUrl,
      width: payload.width,
      height: payload.height,
      altText: payload.altText,
      byteSize: gifBytes.byteLength,
      frameCount,
      durationMs,
      maxByteSize: EMAIL_SAFE_LIMITS.maxByteSize,
    });
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json({ error: 'Server configuration error', code: 'MISSING_ENV', missing: err.keys }, 500);
    }
    console.error('animate-logo error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
