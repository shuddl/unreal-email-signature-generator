import {
  abWinnerNotification,
  buildWeeklyReport,
  eligibleAbTests,
  isWeeklyReportDue,
  type AbBanner,
} from '../../supabase/functions/evaluate-automations/contracts';

const ME = 'user-me';

function banner(overrides: Partial<AbBanner>): AbBanner {
  return {
    id: 'b',
    user_id: ME,
    ab_test_id: 'test-1',
    ab_variant: 'A',
    impressions: 600,
    clicks: 30,
    is_active: true,
    ...overrides,
  };
}

describe('eligibleAbTests', () => {
  it('returns a test whose A and B are both active and past the floor', () => {
    const banners = [banner({ id: 'a' }), banner({ id: 'b', ab_variant: 'B' })];
    expect(eligibleAbTests(banners, ME, 500)).toEqual(['test-1']);
  });

  it('skips a test while either variant is under the impression floor', () => {
    const banners = [banner({ id: 'a' }), banner({ id: 'b', ab_variant: 'B', impressions: 499 })];
    expect(eligibleAbTests(banners, ME, 500)).toEqual([]);
  });

  it('skips a test with only one variant or an inactive variant', () => {
    expect(eligibleAbTests([banner({})], ME, 500)).toEqual([]);
    expect(
      eligibleAbTests([banner({}), banner({ ab_variant: 'B', is_active: false })], ME, 500)
    ).toEqual([]);
  });

  it('never returns a test owned by someone else, even if readable', () => {
    // Org members can read org banners; the RPC runs as service role.
    const banners = [
      banner({ user_id: 'colleague' }),
      banner({ user_id: 'colleague', ab_variant: 'B' }),
    ];
    expect(eligibleAbTests(banners, ME, 500)).toEqual([]);
  });

  it('does not combine variants from two owners into one eligible test', () => {
    const banners = [banner({}), banner({ user_id: 'colleague', ab_variant: 'B' })];
    expect(eligibleAbTests(banners, ME, 500)).toEqual([]);
  });

  it('ignores banners that are not in a test and defaults the floor to 500', () => {
    const banners = [
      banner({ ab_test_id: null }),
      banner({ ab_test_id: 't2', impressions: 499 }),
      banner({ ab_test_id: 't2', ab_variant: 'B', impressions: 499 }),
    ];
    expect(eligibleAbTests(banners, ME, undefined)).toEqual([]);
  });
});

describe('abWinnerNotification', () => {
  it('is null when nothing resolved', () => {
    expect(abWinnerNotification(ME, 0)).toBeNull();
  });

  it('addresses the owner and pluralises', () => {
    expect(abWinnerNotification(ME, 1)).toMatchObject({ user_id: ME, type: 'ab_winner' });
    expect(abWinnerNotification(ME, 3)?.title).toBe('3 A/B tests have winners');
  });
});

describe('isWeeklyReportDue', () => {
  const monday9 = new Date('2026-11-16T09:00:00Z'); // a Monday
  const config = { reportDay: 1, reportHour: 9 };

  it('is due on the configured weekday at the configured hour, first time', () => {
    expect(isWeeklyReportDue(config, monday9, null)).toBe(true);
  });

  it('is not due earlier that day or on another weekday', () => {
    expect(isWeeklyReportDue(config, new Date('2026-11-16T08:59:00Z'), null)).toBe(false);
    expect(isWeeklyReportDue(config, new Date('2026-11-17T10:00:00Z'), null)).toBe(false);
  });

  it('fires once per week: not again the same day, again the next week', () => {
    expect(isWeeklyReportDue(config, new Date('2026-11-16T15:00:00Z'), '2026-11-16T09:00:00Z')).toBe(
      false
    );
    expect(isWeeklyReportDue(config, new Date('2026-11-23T09:00:00Z'), '2026-11-16T09:05:00Z')).toBe(
      true
    );
  });

  it('defaults to Monday 09:00 UTC and tolerates a bad timestamp', () => {
    expect(isWeeklyReportDue({}, monday9, null)).toBe(true);
    expect(isWeeklyReportDue({}, monday9, 'not-a-date')).toBe(true);
  });
});

describe('buildWeeklyReport', () => {
  it('summarises active banners and names the top link', () => {
    const report = buildWeeklyReport(
      ME,
      [
        { impressions: 1000, clicks: 50, is_active: true },
        { impressions: 9999, clicks: 9999, is_active: false },
      ],
      [
        { label: 'Book a call', destination_url: 'https://x.test/a', clicks: 12 },
        { label: null, destination_url: 'https://x.test/b', clicks: 3 },
      ]
    );
    expect(report.user_id).toBe(ME);
    expect(report.body).toContain('1 active banner,');
    expect(report.body).toContain('1000 impressions');
    expect(report.body).toContain('5.0% banner CTR');
    expect(report.body).toContain('15 link clicks');
    expect(report.body).toContain('Top link: Book a call (12 clicks)');
  });

  it('handles an account with no data without dividing by zero', () => {
    const report = buildWeeklyReport(ME, [], []);
    expect(report.body).toContain('0 active banners, 0 impressions, 0.0% banner CTR');
    expect(report.body).not.toContain('Top link');
  });
});
