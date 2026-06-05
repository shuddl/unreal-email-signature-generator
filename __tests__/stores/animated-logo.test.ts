jest.mock('../../lib/supabase', () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

import { useAnimatedLogoStore, friendlyAnimateLogoError } from '../../lib/stores/animated-logo';
import { supabase } from '../../lib/supabase';

beforeEach(() => {
  jest.clearAllMocks();
  useAnimatedLogoStore.setState({ result: null, isGenerating: false, error: null });
});

describe('friendlyAnimateLogoError', () => {
  it('maps known edge-function codes to actionable messages', () => {
    expect(friendlyAnimateLogoError('GIF_TOO_LARGE', 'x')).toMatch(/large|size/i);
    expect(friendlyAnimateLogoError('TOO_MANY_FRAMES', 'x')).toMatch(/frame/i);
    expect(friendlyAnimateLogoError('AI_GENERATION_FAILED', 'x')).toMatch(/generat/i);
    expect(friendlyAnimateLogoError('UNSUPPORTED_MEDIA', 'x')).toMatch(/unsupported|format/i);
    expect(friendlyAnimateLogoError('MISSING_ENV', 'x')).toMatch(/configur/i);
    expect(friendlyAnimateLogoError('ASSET_UPLOAD_FAILED', 'x')).toMatch(/upload/i);
  });

  it('falls back to the provided message for unknown/missing codes', () => {
    expect(friendlyAnimateLogoError(undefined, 'raw fallback')).toBe('raw fallback');
    expect(friendlyAnimateLogoError('SOMETHING_NEW', 'raw fallback')).toBe('raw fallback');
  });
});

describe('useAnimatedLogoStore', () => {
  it('requires a prompt or a source image before calling the function', async () => {
    const res = await useAnimatedLogoStore.getState().generate({});

    expect(res).toBeNull();
    expect(useAnimatedLogoStore.getState().error).toMatch(/prompt|image/i);
    expect(supabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('returns the animated asset on success', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: {
        assetId: 'a1',
        animatedImageUrl: 'https://w/assets/a.gif',
        staticFallbackUrl: 'https://w/assets/a.png',
        firstFrameUrl: 'https://w/assets/a.png',
        width: 240,
        height: 120,
        altText: 'Acme',
        byteSize: 50000,
        frameCount: 12,
        durationMs: 1440,
      },
      error: null,
    });

    const res = await useAnimatedLogoStore.getState().generate({ prompt: 'Acme logo' });

    expect(res?.assetId).toBe('a1');
    expect(supabase.functions.invoke).toHaveBeenCalledWith('animate-logo', {
      body: { prompt: 'Acme logo' },
    });
    expect(useAnimatedLogoStore.getState().result?.animatedImageUrl).toContain('.gif');
    expect(useAnimatedLogoStore.getState().isGenerating).toBe(false);
    expect(useAnimatedLogoStore.getState().error).toBeNull();
  });

  it('surfaces a friendly error when the function returns a known error code', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: { json: async () => ({ code: 'GIF_TOO_LARGE' }) },
      },
    });

    const res = await useAnimatedLogoStore.getState().generate({ prompt: 'Acme logo' });

    expect(res).toBeNull();
    expect(useAnimatedLogoStore.getState().error).toMatch(/large|size/i);
    expect(useAnimatedLogoStore.getState().isGenerating).toBe(false);
  });

  it('clear() resets state', () => {
    useAnimatedLogoStore.setState({
      result: {
        assetId: 'a1',
        animatedImageUrl: 'x',
        staticFallbackUrl: 'y',
        firstFrameUrl: 'z',
        width: 1,
        height: 1,
        altText: '',
        byteSize: 1,
        frameCount: 1,
        durationMs: 1,
      },
      error: 'err',
      isGenerating: true,
    });

    useAnimatedLogoStore.getState().clear();

    expect(useAnimatedLogoStore.getState().result).toBeNull();
    expect(useAnimatedLogoStore.getState().error).toBeNull();
    expect(useAnimatedLogoStore.getState().isGenerating).toBe(false);
  });
});
