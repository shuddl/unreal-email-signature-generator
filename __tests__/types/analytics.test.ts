import type {
  AnalyticsSummary,
  DailySeries,
  LinkSummary,
  BreakdownItem,
} from '../../lib/types/analytics';

describe('Analytics types', () => {
  it('AnalyticsSummary has required shape', () => {
    const summary: AnalyticsSummary = {
      totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
      dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
      topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
      deviceBreakdown: [{ name: 'mobile', count: 60 }],
      emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
    };
    expect(summary.totals.opens).toBe(100);
    expect(summary.dailySeries).toHaveLength(1);
    expect(summary.topLinks[0].label).toBe('Example');
  });

  it('DailySeries has required fields', () => {
    const item: DailySeries = { day: '2026-02-23', opens: 5, clicks: 2 };
    expect(item.day).toBe('2026-02-23');
  });
});
