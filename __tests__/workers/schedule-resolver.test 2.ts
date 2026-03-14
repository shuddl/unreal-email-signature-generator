import { resolveScheduledBanner } from '../../workers/src/utils/schedule-resolver';

function makeCampaignRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'camp_1',
    content_type: 'banner',
    content_config: { bannerId: 'b1' },
    schedule_type: 'one_time',
    schedule_rules: {
      type: 'one_time',
      startDate: '2026-03-01T00:00:00Z',
      endDate: '2026-03-31T23:59:59Z',
    },
    status: 'active',
    ...overrides,
  };
}

describe('worker schedule-resolver', () => {
  it('returns null for empty campaign list', () => {
    expect(resolveScheduledBanner([])).toBeNull();
  });

  it('returns matching one_time campaign within date range', () => {
    const campaigns = [makeCampaignRow()];
    const now = new Date('2026-03-15T12:00:00Z');
    const result = resolveScheduledBanner(campaigns as any, now);
    expect(result).not.toBeNull();
    expect(result!.campaignId).toBe('camp_1');
    expect(result!.bannerId).toBe('b1');
  });

  it('returns null for one_time campaign outside date range', () => {
    const campaigns = [makeCampaignRow()];
    const now = new Date('2026-04-15T12:00:00Z');
    expect(resolveScheduledBanner(campaigns as any, now)).toBeNull();
  });

  it('returns matching recurring campaign on correct day', () => {
    const campaigns = [
      makeCampaignRow({
        id: 'camp_rec',
        schedule_type: 'recurring',
        schedule_rules: { type: 'recurring', daysOfWeek: [2] }, // Tuesday
        content_config: { bannerId: 'b_tue' },
      }),
    ];
    // 2026-03-03 is a Tuesday
    const tuesday = new Date('2026-03-03T12:00:00Z');
    const result = resolveScheduledBanner(campaigns as any, tuesday);
    expect(result!.bannerId).toBe('b_tue');
  });

  it('returns null for recurring campaign on wrong day', () => {
    const campaigns = [
      makeCampaignRow({
        schedule_type: 'recurring',
        schedule_rules: { type: 'recurring', daysOfWeek: [1] }, // Monday only
      }),
    ];
    // 2026-03-03 is a Tuesday
    const tuesday = new Date('2026-03-03T12:00:00Z');
    expect(resolveScheduledBanner(campaigns as any, tuesday)).toBeNull();
  });

  it('prioritizes one_time over recurring', () => {
    const campaigns = [
      makeCampaignRow({
        id: 'rec',
        schedule_type: 'recurring',
        schedule_rules: { type: 'recurring', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
        content_config: { bannerId: 'b_rec' },
      }),
      makeCampaignRow({
        id: 'ot',
        schedule_type: 'one_time',
        content_config: { bannerId: 'b_ot' },
      }),
    ];
    const now = new Date('2026-03-15T12:00:00Z');
    const result = resolveScheduledBanner(campaigns as any, now);
    expect(result!.campaignId).toBe('ot');
    expect(result!.bannerId).toBe('b_ot');
  });

  it('ignores non-banner campaigns', () => {
    const campaigns = [
      makeCampaignRow({ content_type: 'announcement' }),
    ];
    expect(resolveScheduledBanner(campaigns as any, new Date('2026-03-15T12:00:00Z'))).toBeNull();
  });

  it('ignores completed campaigns', () => {
    const campaigns = [
      makeCampaignRow({ status: 'completed' }),
    ];
    expect(resolveScheduledBanner(campaigns as any, new Date('2026-03-15T12:00:00Z'))).toBeNull();
  });
});
