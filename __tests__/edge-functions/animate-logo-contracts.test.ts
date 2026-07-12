import {
  EMAIL_SAFE_LIMITS,
  parseAnimateLogoPayload,
  enforceEmailSafeGif,
  emailSafeStillMime,
  buildAnimateLogoPrompt,
  buildAnimatedAssetRecord,
} from '../../supabase/functions/animate-logo/contracts';

describe('animate-logo contracts', () => {
  describe('parseAnimateLogoPayload', () => {
    it('rejects a non-object body', () => {
      expect(parseAnimateLogoPayload(null)).toMatchObject({ ok: false, code: 'INVALID_BODY' });
      expect(parseAnimateLogoPayload([])).toMatchObject({ ok: false, code: 'INVALID_BODY' });
    });

    it('requires a prompt or a sourceImageUrl', () => {
      expect(parseAnimateLogoPayload({})).toMatchObject({ ok: false, code: 'MISSING_SOURCE' });
    });

    it('rejects an over-long prompt', () => {
      const res = parseAnimateLogoPayload({ prompt: 'x'.repeat(501) });
      expect(res).toMatchObject({ ok: false, code: 'PROMPT_TOO_LONG' });
    });

    it('rejects a non-http(s) sourceImageUrl', () => {
      const res = parseAnimateLogoPayload({ sourceImageUrl: 'ftp://x/logo.png' });
      expect(res).toMatchObject({ ok: false, code: 'INVALID_SOURCE_URL' });
    });

    it('rejects a non-http(s) linkUrl', () => {
      const res = parseAnimateLogoPayload({ prompt: 'acme logo', linkUrl: 'javascript:alert(1)' });
      expect(res).toMatchObject({ ok: false, code: 'INVALID_LINK_URL' });
    });

    it('accepts a valid prompt and normalizes defaults', () => {
      const res = parseAnimateLogoPayload({ prompt: '  Acme animated logo  ' });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.prompt).toBe('Acme animated logo');
        expect(res.value.altText).toBe('Animated logo');
        expect(res.value.animationPreset).toBe('shimmer');
        expect(res.value.linkUrl).toBeNull();
      }
    });

    it('clamps dimensions into the email-safe range', () => {
      const tooBig = parseAnimateLogoPayload({ prompt: 'logo', width: 5000, height: 5000 });
      expect(tooBig.ok).toBe(true);
      if (tooBig.ok) {
        expect(tooBig.value.width).toBeLessThanOrEqual(EMAIL_SAFE_LIMITS.maxWidth);
        expect(tooBig.value.height).toBeLessThanOrEqual(EMAIL_SAFE_LIMITS.maxHeight);
      }

      const tooSmall = parseAnimateLogoPayload({ prompt: 'logo', width: 1, height: 1 });
      expect(tooSmall.ok).toBe(true);
      if (tooSmall.ok) {
        expect(tooSmall.value.width).toBeGreaterThanOrEqual(16);
      }
    });

    it('falls back to a known preset for an unknown animationPreset', () => {
      const res = parseAnimateLogoPayload({ prompt: 'logo', animationPreset: 'explode' });
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.value.animationPreset).toBe('shimmer');
    });
  });

  describe('enforceEmailSafeGif', () => {
    const valid = {
      byteSize: 50_000,
      frameCount: 8,
      width: 240,
      height: 120,
      mimeType: 'image/gif',
    };

    it('accepts an email-safe GIF', () => {
      expect(enforceEmailSafeGif(valid)).toMatchObject({ ok: true });
    });

    it('rejects a non-GIF mime type (no WebP/PNG animated)', () => {
      expect(enforceEmailSafeGif({ ...valid, mimeType: 'image/webp' })).toMatchObject({
        ok: false,
        code: 'NOT_GIF',
      });
    });

    it('rejects a GIF over the byte budget', () => {
      expect(
        enforceEmailSafeGif({ ...valid, byteSize: EMAIL_SAFE_LIMITS.maxByteSize + 1 })
      ).toMatchObject({ ok: false, code: 'GIF_TOO_LARGE' });
    });

    it('rejects a GIF with too many frames', () => {
      expect(
        enforceEmailSafeGif({ ...valid, frameCount: EMAIL_SAFE_LIMITS.maxFrameCount + 1 })
      ).toMatchObject({ ok: false, code: 'TOO_MANY_FRAMES' });
    });

    it('rejects a GIF that exceeds max dimensions', () => {
      expect(
        enforceEmailSafeGif({ ...valid, width: EMAIL_SAFE_LIMITS.maxWidth + 1 })
      ).toMatchObject({ ok: false, code: 'GIF_DIMENSIONS' });
    });
  });

  describe('emailSafeStillMime', () => {
    it('keeps png and jpeg', () => {
      expect(emailSafeStillMime('image/png')).toBe('image/png');
      expect(emailSafeStillMime('image/jpeg')).toBe('image/jpeg');
    });

    it('coerces unsupported (e.g. webp) to png for email clients', () => {
      expect(emailSafeStillMime('image/webp')).toBe('image/png');
      expect(emailSafeStillMime('image/gif')).toBe('image/png');
    });
  });

  describe('buildAnimateLogoPrompt', () => {
    it('includes the user prompt and the animation preset intent', () => {
      const prompt = buildAnimateLogoPrompt({
        prompt: 'Acme rocket logo',
        animationPreset: 'shimmer',
        width: 240,
        height: 120,
      });
      expect(prompt).toContain('Acme rocket logo');
      expect(prompt.toLowerCase()).toContain('logo');
      // first frame should read as a complete logo (some clients only show frame 1)
      expect(prompt.toLowerCase()).toContain('first frame');
    });
  });

  describe('buildAnimatedAssetRecord', () => {
    it('builds an owner-scoped row with the email-safety metadata', () => {
      const row = buildAnimatedAssetRecord({
        userId: 'user-1',
        sourceImageUrl: 'https://cdn/x.png',
        animatedGifUrl: 'https://w/assets/a.gif',
        staticFallbackUrl: 'https://w/assets/a.png',
        firstFrameUrl: 'https://w/assets/a-frame1.png',
        width: 240,
        height: 120,
        byteSize: 50_000,
        frameCount: 8,
        durationMs: 1600,
        provider: 'gemini',
      });

      expect(row).toMatchObject({
        user_id: 'user-1',
        animated_gif_url: 'https://w/assets/a.gif',
        static_fallback_url: 'https://w/assets/a.png',
        first_frame_url: 'https://w/assets/a-frame1.png',
        width: 240,
        height: 120,
        byte_size: 50_000,
        frame_count: 8,
        duration_ms: 1600,
        provider: 'gemini',
        status: 'ready',
      });
    });
  });
});
