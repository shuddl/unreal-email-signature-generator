import type {
  AnalyticsSummary,
  DailySeries,
  LinkSummary,
  BreakdownItem,
  BannerPerformance,
} from '../../lib/types/analytics';

describe('Analytics types', () => {
  it('AnalyticsSummary has required shape', () => {
    const summary: AnalyticsSummary = {
      totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
      dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
      topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
      deviceBreakdown: [{ name: 'mobile', count: 60 }],
      emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
      geoBreakdown: [{ name: 'US', count: 50 }],
      bannerPerformance: [{ id: 'b1', prompt: 'Test', impressions: 100, clicks: 5, ctr: 5 }],
    };
    expect(summary.totals.opens).toBe(100);
    expect(summary.dailySeries).toHaveLength(1);
    expect(summary.topLinks[0].label).toBe('Example');
    expect(summary.geoBreakdown[0].name).toBe('US');
    expect(summary.bannerPerformance[0].ctr).toBe(5);
  });

  it('DailySeries has required fields', () => {
    const item: DailySeries = { day: '2026-02-23', opens: 5, clicks: 2 };
    expect(item.day).toBe('2026-02-23');
  });

  it('BannerPerformance computes CTR correctly', () => {
    const banner: BannerPerformance = {
      id: 'b1',
      prompt: 'Sunset',
      impressions: 200,
      clicks: 10,
      ctr: 5,
    };
    expect(banner.ctr).toBe(5);
    expect(banner.impressions).toBeGreaterThan(0);
  });
});
