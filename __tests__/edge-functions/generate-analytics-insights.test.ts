import {
  parseAiInsights,
  parseInsightsPeriod,
} from '../../supabase/functions/generate-analytics-insights/contracts';

describe('generate-analytics-insights contracts', () => {
  describe('parseInsightsPeriod', () => {
    it('defaults to 30d when period is missing or invalid', () => {
      expect(parseInsightsPeriod({})).toEqual({ period: '30d', days: 30 });
      expect(parseInsightsPeriod({ period: 'invalid' })).toEqual({ period: '30d', days: 30 });
    });

    it('supports explicit 7d period', () => {
      expect(parseInsightsPeriod({ period: '7d' })).toEqual({ period: '7d', days: 7 });
    });
  });

  describe('parseAiInsights', () => {
    it('returns null for invalid JSON or missing insights', () => {
      expect(parseAiInsights('not json')).toBeNull();
      expect(parseAiInsights('{"insights":[]}')).toBeNull();
      expect(parseAiInsights('{"foo":"bar"}')).toBeNull();
    });

    it('normalizes and sorts insights by priority', () => {
      const aiText = JSON.stringify({
        insights: [
          {
            type: 'win',
            title: 'High opens',
            description: 'Great performance',
            priority: 3,
            suggestedAction: null,
          },
          {
            type: 'bad_type',
            title: 'Need work',
            description: 'Low CTR',
            priority: 12,
            suggestedAction: 'Test a stronger CTA',
          },
        ],
      });

      const ids = ['id-1', 'id-2'];
      let idx = 0;
      const parsed = parseAiInsights(aiText, () => ids[idx++]);

      expect(parsed).toEqual([
        {
          id: 'id-2',
          type: 'action',
          title: 'Need work',
          description: 'Low CTR',
          priority: 10,
          suggestedAction: 'Test a stronger CTA',
        },
        {
          id: 'id-1',
          type: 'win',
          title: 'High opens',
          description: 'Great performance',
          priority: 3,
          suggestedAction: undefined,
        },
      ]);
    });

    it('limits insights to top five after normalization', () => {
      const insights = Array.from({ length: 7 }).map((_, i) => ({
        type: 'action',
        title: `title ${i}`,
        description: `description ${i}`,
        priority: i + 1,
      }));
      const parsed = parseAiInsights(JSON.stringify({ insights }), () => 'id');
      expect(parsed).toHaveLength(5);
    });
  });
});
