// Pure, runtime-agnostic logic for the animate-logo edge function.
//
// Kept free of Deno globals and esm.sh imports so it can be unit-tested in jest.
// index.ts (Deno.serve + Gemini + GIF encoding + R2 + DB) imports from here.

export const EMAIL_SAFE_LIMITS = {
  maxWidth: 600,
  maxHeight: 600,
  // Animated GIFs must stay small — many clients (and gateways) choke on heavy
  // signatures, and Gmail clips large messages.
  maxByteSize: 1_000_000, // 1 MB
  maxFrameCount: 60,
  minDimension: 16,
} as const;

export const ANIMATION_PRESETS = ['shimmer', 'fade', 'pulse', 'reveal'] as const;
export type AnimationPreset = (typeof ANIMATION_PRESETS)[number];

export interface AnimateLogoPayload {
  prompt?: string;
  sourceImageUrl?: string;
  width: number;
  height: number;
  altText: string;
  linkUrl: string | null;
  animationPreset: AnimationPreset;
}

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; code: string; status: number };

function fail(error: string, code: string, status: number): ParseResult<never> {
  return { ok: false, error, code, status };
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function clampDimension(value: unknown, fallback: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(EMAIL_SAFE_LIMITS.minDimension, Math.min(n, max));
}

export function parseAnimateLogoPayload(body: unknown): ParseResult<AnimateLogoPayload> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return fail('Invalid request body', 'INVALID_BODY', 400);
  }

  const b = body as Record<string, unknown>;
  const prompt = typeof b.prompt === 'string' ? b.prompt.trim() : '';
  const sourceImageUrl = typeof b.sourceImageUrl === 'string' ? b.sourceImageUrl.trim() : '';

  if (!prompt && !sourceImageUrl) {
    return fail('A prompt or sourceImageUrl is required', 'MISSING_SOURCE', 400);
  }
  if (prompt && prompt.length > 500) {
    return fail('Prompt must be 500 characters or less', 'PROMPT_TOO_LONG', 400);
  }
  if (sourceImageUrl && !isHttpUrl(sourceImageUrl)) {
    return fail('Invalid sourceImageUrl', 'INVALID_SOURCE_URL', 400);
  }

  let linkUrl: string | null = null;
  if (b.linkUrl != null && typeof b.linkUrl === 'string' && b.linkUrl.trim().length > 0) {
    const trimmed = b.linkUrl.trim();
    if (!isHttpUrl(trimmed)) {
      return fail('Invalid linkUrl', 'INVALID_LINK_URL', 400);
    }
    linkUrl = trimmed;
  }

  const width = clampDimension(b.width, 200, EMAIL_SAFE_LIMITS.maxWidth);
  const height = clampDimension(b.height, 200, EMAIL_SAFE_LIMITS.maxHeight);

  const altTextRaw = typeof b.altText === 'string' ? b.altText.trim() : '';
  const altText = altTextRaw.length > 0 ? altTextRaw.slice(0, 100) : 'Animated logo';

  const presetRaw = typeof b.animationPreset === 'string' ? b.animationPreset : '';
  const animationPreset: AnimationPreset = (ANIMATION_PRESETS as readonly string[]).includes(
    presetRaw
  )
    ? (presetRaw as AnimationPreset)
    : 'shimmer';

  return {
    ok: true,
    value: {
      prompt: prompt || undefined,
      sourceImageUrl: sourceImageUrl || undefined,
      width,
      height,
      altText,
      linkUrl,
      animationPreset,
    },
  };
}

export interface GifMeta {
  byteSize: number;
  frameCount: number;
  width: number;
  height: number;
  mimeType: string;
}

export function enforceEmailSafeGif(meta: GifMeta): ParseResult<GifMeta> {
  if (meta.mimeType !== 'image/gif') {
    return fail('Animated asset must be image/gif', 'NOT_GIF', 422);
  }
  if (meta.byteSize > EMAIL_SAFE_LIMITS.maxByteSize) {
    return fail('Animated GIF exceeds the email size budget', 'GIF_TOO_LARGE', 422);
  }
  if (meta.frameCount > EMAIL_SAFE_LIMITS.maxFrameCount) {
    return fail('Animated GIF has too many frames', 'TOO_MANY_FRAMES', 422);
  }
  if (meta.width > EMAIL_SAFE_LIMITS.maxWidth || meta.height > EMAIL_SAFE_LIMITS.maxHeight) {
    return fail('Animated GIF exceeds max dimensions', 'GIF_DIMENSIONS', 422);
  }
  return { ok: true, value: meta };
}

/** Email clients have poor WebP support — coerce stills to PNG/JPEG. */
export function emailSafeStillMime(mime: string): string {
  return ['image/jpeg', 'image/png'].includes(mime) ? mime : 'image/png';
}

const PRESET_INTENT: Record<AnimationPreset, string> = {
  shimmer: 'a subtle light shimmer sweeping across the mark',
  fade: 'a gentle fade-in of the mark',
  pulse: 'a soft, slow pulse of the mark',
  reveal: 'a clean left-to-right reveal of the mark',
};

export function buildAnimateLogoPrompt(params: {
  prompt: string;
  animationPreset: AnimationPreset;
  width: number;
  height: number;
}): string {
  const intent = PRESET_INTENT[params.animationPreset] ?? PRESET_INTENT.shimmer;
  return [
    `Create a clean, email-safe company logo (${params.width}x${params.height} pixels) for: ${params.prompt.trim()}.`,
    `It will be animated with ${intent}.`,
    'Flat, high-contrast, transparent or solid background, no surrounding text.',
    'The first frame must read as a complete, finished logo because some email clients only display the first frame.',
  ].join(' ');
}

export function buildAnimatedAssetRecord(params: {
  userId: string;
  sourceImageUrl: string | null;
  animatedGifUrl: string;
  staticFallbackUrl: string;
  firstFrameUrl: string;
  width: number;
  height: number;
  byteSize: number;
  frameCount: number;
  durationMs: number;
  provider: string;
}): Record<string, unknown> {
  return {
    user_id: params.userId,
    source_image_url: params.sourceImageUrl,
    animated_gif_url: params.animatedGifUrl,
    static_fallback_url: params.staticFallbackUrl,
    first_frame_url: params.firstFrameUrl,
    width: params.width,
    height: params.height,
    byte_size: params.byteSize,
    frame_count: params.frameCount,
    duration_ms: params.durationMs,
    provider: params.provider,
    provider_metadata: {},
    status: 'ready',
    moderation_state: 'pending',
  };
}
