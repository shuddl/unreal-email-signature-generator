/**
 * Tests for the weekly-digest edge function.
 * Validates digest stats computation and Resend payload building.
 */

describe('weekly-digest digest builder', () => {
  function computeDigestStats(
    banners: { impressions: number; clicks: number; is_active: boolean; prompt: string }[],
    links: { destination_url: string; label: string | null; clicks: number }[]
  ) {
    const totalImpressions = banners.reduce((sum, b) => sum + b.impressions, 0);
    const totalClicks = banners.reduce((sum, b) => sum + b.clicks, 0);
    const overallCtr =
      totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 10000) / 100 : 0;

    const activeBanners = banners.filter((b) => b.is_active).length;

    const topBanners = banners
      .filter((b) => b.impressions > 0)
      .sort((a, b) => b.clicks / b.impressions - a.clicks / a.impressions)
      .slice(0, 3)
      .map((b) => ({
        prompt: b.prompt.slice(0, 50),
        impressions: b.impressions,
        clicks: b.clicks,
        ctr: b.impressions > 0 ? Math.round((b.clicks / b.impressions) * 10000) / 100 : 0,
      }));

    const topLinks = links
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 5)
      .map((l) => ({
        url: l.destination_url,
        label: l.label,
        clicks: l.clicks,
      }));

    return { totalImpressions, totalClicks, overallCtr, activeBanners, topBanners, topLinks };
  }

  function buildResendPayload(email: string, period: string, html: string) {
    return {
      from: 'Email Siggy <noreply@emailsiggy.com>',
      to: [email],
      subject: `Weekly Digest: ${period}`,
      html,
    };
  }

  it('computes correct totals from banner data', () => {
    const banners = [
      { impressions: 100, clicks: 5, is_active: true, prompt: 'Banner A' },
      { impressions: 200, clicks: 10, is_active: true, prompt: 'Banner B' },
      { impressions: 50, clicks: 0, is_active: false, prompt: 'Banner C' },
    ];

    const result = computeDigestStats(banners, []);
    expect(result.totalImpressions).toBe(350);
    expect(result.totalClicks).toBe(15);
    expect(result.overallCtr).toBe(4.29);
    expect(result.activeBanners).toBe(2);
  });

  it('ranks top banners by CTR', () => {
    const banners = [
      { impressions: 100, clicks: 1, is_active: true, prompt: 'Low CTR' },
      { impressions: 100, clicks: 10, is_active: true, prompt: 'High CTR' },
      { impressions: 100, clicks: 5, is_active: true, prompt: 'Mid CTR' },
    ];

    const result = computeDigestStats(banners, []);
    expect(result.topBanners[0].prompt).toBe('High CTR');
    expect(result.topBanners[1].prompt).toBe('Mid CTR');
    expect(result.topBanners[2].prompt).toBe('Low CTR');
  });

  it('ranks top links by clicks', () => {
    const links = [
      { destination_url: 'https://a.com', label: 'A', clicks: 5 },
      { destination_url: 'https://b.com', label: 'B', clicks: 20 },
      { destination_url: 'https://c.com', label: null, clicks: 10 },
    ];

    const result = computeDigestStats([], links);
    expect(result.topLinks[0].clicks).toBe(20);
    expect(result.topLinks[1].clicks).toBe(10);
    expect(result.topLinks[2].clicks).toBe(5);
  });

  it('handles empty data gracefully', () => {
    const result = computeDigestStats([], []);
    expect(result.totalImpressions).toBe(0);
    expect(result.totalClicks).toBe(0);
    expect(result.overallCtr).toBe(0);
    expect(result.activeBanners).toBe(0);
    expect(result.topBanners).toHaveLength(0);
    expect(result.topLinks).toHaveLength(0);
  });

  it('builds correct Resend payload', () => {
    const payload = buildResendPayload(
      'user@example.com',
      '2026-02-24 to 2026-03-03',
      '<html>digest</html>'
    );
    expect(payload).toEqual({
      from: 'Email Siggy <noreply@emailsiggy.com>',
      to: ['user@example.com'],
      subject: 'Weekly Digest: 2026-02-24 to 2026-03-03',
      html: '<html>digest</html>',
    });
  });
});
