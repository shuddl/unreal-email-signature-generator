import {
  buildCopyPrompt,
  isValidBannerId,
  isValidCopyStyle,
  parseAndNormalizeVariants,
} from '../../supabase/functions/generate-banner-copy/contracts';

describe('generate-banner-copy contracts', () => {
  describe('isValidBannerId', () => {
    it('accepts valid UUID values', () => {
      expect(isValidBannerId('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    });

    it('rejects invalid UUID values', () => {
      expect(isValidBannerId('not-a-uuid')).toBe(false);
      expect(isValidBannerId(undefined)).toBe(false);
    });
  });

  describe('isValidCopyStyle', () => {
    it('accepts known styles', () => {
      expect(isValidCopyStyle('urgency')).toBe(true);
      expect(isValidCopyStyle('benefit')).toBe(true);
      expect(isValidCopyStyle('social_proof')).toBe(true);
      expect(isValidCopyStyle('curiosity')).toBe(true);
    });

    it('rejects unknown styles', () => {
      expect(isValidCopyStyle('playful')).toBe(false);
      expect(isValidCopyStyle('')).toBe(false);
    });
  });

  describe('buildCopyPrompt', () => {
    it('includes goal, audience and style guidance', () => {
      const prompt = buildCopyPrompt('Increase demo bookings', 'SaaS founders', 'benefit');
      expect(prompt).toContain('Goal: Increase demo bookings');
      expect(prompt).toContain('Target audience: SaaS founders');
      expect(prompt).toContain('Copy style: emphasize key benefits and value');
      expect(prompt).toContain('Generate exactly 3 variants.');
    });
  });

  describe('parseAndNormalizeVariants', () => {
    it('parses valid variant JSON and trims/limits fields', () => {
      const raw = JSON.stringify({
        variants: [
          {
            headline: '  Book More Demos Today  ',
            subtext: 'Short value statement',
            cta: '  Start Now  ',
          },
          {
            headline: 'A'.repeat(120),
            subtext: 'B'.repeat(200),
            cta: 'C'.repeat(80),
          },
        ],
      });

      const variants = parseAndNormalizeVariants(raw);
      expect(variants).toHaveLength(2);
      expect(variants[0]).toEqual({
        headline: 'Book More Demos Today',
        subtext: 'Short value statement',
        cta: 'Start Now',
      });
      expect(variants[1].headline).toHaveLength(80);
      expect(variants[1].subtext).toHaveLength(150);
      expect(variants[1].cta).toHaveLength(40);
    });

    it('throws for invalid JSON', () => {
      expect(() => parseAndNormalizeVariants('{invalid')).toThrow('invalid_json');
    });

    it('throws for missing/invalid variants arrays', () => {
      expect(() => parseAndNormalizeVariants(JSON.stringify({}))).toThrow(
        'invalid_variants_structure'
      );
      expect(() => parseAndNormalizeVariants(JSON.stringify({ variants: [] }))).toThrow(
        'invalid_variants_structure'
      );
    });
  });
});
