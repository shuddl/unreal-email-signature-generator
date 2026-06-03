import {
  ensureLineHeight,
  hasRequiredConfigShape,
  normalizeClaudeJsonText,
  parseGeneratePayload,
  parseGeneratedConfig,
} from '../../supabase/functions/generate-signature/contracts';

describe('generate-signature contracts', () => {
  describe('parseGeneratePayload', () => {
    it('rejects missing or short briefs', () => {
      expect(parseGeneratePayload(null)).toEqual({
        error: 'brief must be at least 10 characters',
        code: 'INVALID_BRIEF',
        status: 400,
      });

      expect(parseGeneratePayload({ brief: 'short' })).toEqual({
        error: 'brief must be at least 10 characters',
        code: 'INVALID_BRIEF',
        status: 400,
      });
    });

    it('returns normalized payload for valid briefs', () => {
      expect(
        parseGeneratePayload({
          brief: '  Build a premium signature for SDR outreach  ',
          agentProfile: { tone: 'direct' },
        })
      ).toEqual({
        brief: 'Build a premium signature for SDR outreach',
        agentProfile: { tone: 'direct' },
      });
    });
  });

  describe('normalizeClaudeJsonText', () => {
    it('strips code fences when present', () => {
      const fenced = '```json\n{"layout":"horizontal","blocks":[],"styles":{}}\n```';
      expect(normalizeClaudeJsonText(fenced)).toBe(
        '{"layout":"horizontal","blocks":[],"styles":{}}'
      );
    });
  });

  describe('parseGeneratedConfig and shape checks', () => {
    it('parses valid JSON config', () => {
      const parsed = parseGeneratedConfig(
        '{"layout":"horizontal","blocks":[{"id":"identity_1","type":"identity","enabled":true,"order":0,"config":{}}],"styles":{"primaryColor":"#111111","secondaryColor":"#222222","fontFamily":"Arial","fontSize":14,"lineHeight":1.4,"linkColor":"#333333","maxWidth":600}}'
      );
      expect(parsed).not.toBeNull();
      expect(hasRequiredConfigShape(parsed)).toBe(true);
    });

    it('returns null for invalid JSON', () => {
      expect(parseGeneratedConfig('{bad json')).toBeNull();
    });

    it('detects missing structural fields', () => {
      expect(
        hasRequiredConfigShape({
          layout: 'horizontal',
          blocks: [],
          styles: {},
        })
      ).toBe(false);
    });
  });

  describe('ensureLineHeight', () => {
    it('adds default lineHeight when missing/invalid', () => {
      const normalized = ensureLineHeight({
        layout: 'horizontal',
        blocks: [{ id: 'identity_1', type: 'identity', enabled: true, order: 0, config: {} }],
        styles: {
          primaryColor: '#111111',
          secondaryColor: '#222222',
          fontFamily: 'Arial',
          fontSize: 14,
          lineHeight: 0,
          linkColor: '#333333',
          maxWidth: 600,
        },
      });

      expect(normalized.styles.lineHeight).toBe(1.4);
    });
  });
});
