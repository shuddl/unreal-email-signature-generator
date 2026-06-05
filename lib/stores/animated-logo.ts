import { create } from 'zustand';
import { supabase } from '../supabase';

export interface AnimatedLogoResult {
  assetId: string;
  animatedImageUrl: string;
  staticFallbackUrl: string;
  firstFrameUrl: string;
  width: number;
  height: number;
  altText: string;
  byteSize: number;
  frameCount: number;
  durationMs: number;
}

export interface AnimateLogoInput {
  prompt?: string;
  sourceImageUrl?: string;
  animationPreset?: string;
  width?: number;
  height?: number;
  altText?: string;
  linkUrl?: string | null;
}

// Maps animate-logo edge-function error codes to actionable user messages.
const ERROR_MESSAGES: Record<string, string> = {
  GIF_TOO_LARGE: 'The animated logo is too large for email. Try smaller dimensions.',
  GIF_DIMENSIONS: 'The animated logo exceeds the maximum size. Try smaller dimensions.',
  TOO_MANY_FRAMES: 'The animation has too many frames. Try a simpler preset.',
  AI_GENERATION_FAILED: 'Logo generation failed. Please try again.',
  AI_EMPTY_RESPONSE: 'Logo generation returned nothing. Please try again.',
  UNSUPPORTED_MEDIA: 'Unsupported image format. Use a PNG or JPEG.',
  SOURCE_FETCH_FAILED: 'Could not load that image. Check the URL and try again.',
  ASSET_UPLOAD_FAILED: 'Upload failed. Please try again.',
  MISSING_ENV: 'Animated logos are not configured on the server yet.',
  INVALID_SOURCE_URL: 'That image URL is not valid.',
  INVALID_LINK_URL: 'That link URL is not valid.',
};

export function friendlyAnimateLogoError(code: string | undefined, fallback: string): string {
  return (code && ERROR_MESSAGES[code]) || fallback;
}

async function extractErrorCode(error: unknown): Promise<string | undefined> {
  const ctx = (error as { context?: { json?: () => Promise<{ code?: string }> } } | null)?.context;
  if (ctx?.json) {
    try {
      const body = await ctx.json();
      return body?.code;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

interface AnimatedLogoStore {
  result: AnimatedLogoResult | null;
  isGenerating: boolean;
  error: string | null;
  generate: (input: AnimateLogoInput) => Promise<AnimatedLogoResult | null>;
  clear: () => void;
}

export const useAnimatedLogoStore = create<AnimatedLogoStore>((set) => ({
  result: null,
  isGenerating: false,
  error: null,

  generate: async (input) => {
    const prompt = input.prompt?.trim() ?? '';
    const sourceImageUrl = input.sourceImageUrl?.trim() ?? '';
    if (!prompt && !sourceImageUrl) {
      set({ error: 'Enter a prompt or an image URL to animate.' });
      return null;
    }

    set({ isGenerating: true, error: null });

    // Strip empty fields so the edge function receives a clean body.
    const body: Record<string, unknown> = {};
    if (prompt) body.prompt = prompt;
    if (sourceImageUrl) body.sourceImageUrl = sourceImageUrl;
    if (input.animationPreset) body.animationPreset = input.animationPreset;
    if (input.width != null) body.width = input.width;
    if (input.height != null) body.height = input.height;
    if (input.altText) body.altText = input.altText;
    if (input.linkUrl) body.linkUrl = input.linkUrl;

    const { data, error } = await supabase.functions.invoke('animate-logo', { body });

    if (error) {
      const code = await extractErrorCode(error);
      const fallback =
        (error as { message?: string })?.message ?? 'Animation failed. Please try again.';
      set({ isGenerating: false, error: friendlyAnimateLogoError(code, fallback) });
      return null;
    }

    if (!data || typeof data !== 'object' || !(data as { assetId?: string }).assetId) {
      set({ isGenerating: false, error: 'Animation failed. Please try again.' });
      return null;
    }

    const result = data as AnimatedLogoResult;
    set({ isGenerating: false, result, error: null });
    return result;
  },

  clear: () => set({ result: null, isGenerating: false, error: null }),
}));
