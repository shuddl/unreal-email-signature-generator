import {
  buildDigestEmailPayload,
  buildDigestNotification,
  buildDigestStats,
  isAuthorizedServiceInvocation,
  summarizeBatchResults,
  wantsWeeklyDigest,
} from '../../supabase/functions/weekly-digest/contracts';

describe('weekly-digest contracts', () => {
  it('builds weekly digest stats from windowed banner and link metrics', () => {
    const digest = buildDigestStats({
      period: '2026-03-09 to 2026-03-16',
      signatureCount: 3,
      activeBanners: 2,
      bannerMetrics: [
        { prompt: 'Starter banner', impressions: 100, clicks: 4 },
        { prompt: 'Winner banner', impressions: 50, clicks: 8 },
        { prompt: 'Quiet banner', impressions: 10, clicks: 0 },
      ],
      linkMetrics: [
        { url: 'https://b.example.com', label: 'Book demo', clicks: 12 },
        { url: 'https://a.example.com', label: null, clicks: 4 },
      ],
    });

    expect(digest.period).toBe('2026-03-09 to 2026-03-16');
    expect(digest.signatureCount).toBe(3);
    expect(digest.activeBanners).toBe(2);
    expect(digest.totalImpressions).toBe(160);
    expect(digest.totalClicks).toBe(12);
    expect(digest.overallCtr).toBe(7.5);
    expect(digest.topBanners.map((banner) => banner.prompt)).toEqual([
      'Winner banner',
      'Starter banner',
      'Quiet banner',
    ]);
    expect(digest.topLinks.map((link) => link.clicks)).toEqual([12, 4]);
  });

  it('builds the in-app notification copy for a ready digest', () => {
    const notification = buildDigestNotification({
      period: '2026-03-09 to 2026-03-16',
      signatureCount: 2,
      activeBanners: 1,
      totalImpressions: 420,
      totalClicks: 21,
      overallCtr: 5,
      topBanners: [],
      topLinks: [],
    });

    expect(notification).toEqual({
      type: 'weekly_report',
      title: 'Weekly digest is ready',
      body: '21 clicks from 420 impressions across 2 signatures. CTR: 5%.',
      actionUrl: '/analytics',
    });
  });

  it('accepts only exact service-role bearer authorization', () => {
    expect(isAuthorizedServiceInvocation('Bearer service-role-key', 'service-role-key')).toBe(true);
    expect(
      isAuthorizedServiceInvocation('Bearer cron-secret', 'service-role-key', 'cron-secret')
    ).toBe(true);
    expect(isAuthorizedServiceInvocation('Bearer wrong-key', 'service-role-key')).toBe(false);
    expect(isAuthorizedServiceInvocation('service-role-key', 'service-role-key')).toBe(false);
    expect(isAuthorizedServiceInvocation(null, 'service-role-key')).toBe(false);
  });

  it('defaults weekly digest to enabled unless explicitly opted out', () => {
    expect(wantsWeeklyDigest(undefined)).toBe(true);
    expect(wantsWeeklyDigest(null)).toBe(true);
    expect(wantsWeeklyDigest({ weekly_digest: true })).toBe(true);
    expect(wantsWeeklyDigest({ weekly_digest: false })).toBe(false);
  });

  it('summarizes service batch results', () => {
    expect(
      summarizeBatchResults([
        { userId: 'u1', status: 'sent' },
        { userId: 'u2', status: 'sent' },
        { userId: 'u3', status: 'skipped' },
        { userId: 'u4', status: 'error' },
      ])
    ).toEqual({
      sent: 2,
      skipped: 1,
      errors: 1,
    });
  });

  it('builds the resend payload for digest delivery', () => {
    expect(
      buildDigestEmailPayload(
        'user@example.com',
        '2026-03-09 to 2026-03-16',
        '<html>digest</html>'
      )
    ).toEqual({
      from: 'Email Siggy <noreply@emailsiggy.com>',
      to: ['user@example.com'],
      subject: 'Weekly Digest: 2026-03-09 to 2026-03-16',
      html: '<html>digest</html>',
    });
  });
});
