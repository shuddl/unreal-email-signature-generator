import {
  resolveActiveCampaign,
  isCampaignActive,
  getRotatingIndex,
} from '../../lib/scheduling/resolve';
import type { CampaignRecord } from '../../lib/types/campaign';

function makeCampaign(overrides: Partial<CampaignRecord> = {}): CampaignRecord {
  return {
    id: 'c1',
    name: 'Test',
    description: null,
    contentType: 'banner',
    contentConfig: { bannerId: 'b1' },
    defaultContentConfig: null,
    scheduleType: 'one_time',
    scheduleRules: {
      type: 'one_time',
      startDate: '2026-03-01T00:00:00Z',
      endDate: '2026-03-31T23:59:59Z',
    },
    targetScope: 'self',
    targetIds: [],
    status: 'active',
    timezone: 'America/New_York',
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
    ...overrides,
  };
}

describe('schedule resolver', () => {
  describe('isCampaignActive', () => {
    it('returns true for one_time campaign within date range', () => {
      const campaign = makeCampaign();
      const now = new Date('2026-03-15T12:00:00Z');
      expect(isCampaignActive(campaign, now)).toBe(true);
    });

    it('returns false for one_time campaign before start date', () => {
      const campaign = makeCampaign();
      const now = new Date('2026-02-15T12:00:00Z');
      expect(isCampaignActive(campaign, now)).toBe(false);
    });

    it('returns false for one_time campaign after end date', () => {
      const campaign = makeCampaign();
      const now = new Date('2026-04-15T12:00:00Z');
      expect(isCampaignActive(campaign, now)).toBe(false);
    });

    it('returns true for recurring campaign on matching day', () => {
      const campaign = makeCampaign({
        scheduleType: 'recurring',
        scheduleRules: { type: 'recurring', daysOfWeek: [1, 2, 3, 4, 5] }, // Mon-Fri
      });
      // 2026-03-03 is a Tuesday (day 2)
      const tuesday = new Date('2026-03-03T12:00:00Z');
      expect(isCampaignActive(campaign, tuesday)).toBe(true);
    });

    it('returns false for recurring campaign on non-matching day', () => {
      const campaign = makeCampaign({
        scheduleType: 'recurring',
        scheduleRules: { type: 'recurring', daysOfWeek: [1, 2, 3, 4, 5] },
      });
      // 2026-03-01 is a Sunday (day 0)
      const sunday = new Date('2026-03-01T12:00:00Z');
      expect(isCampaignActive(campaign, sunday)).toBe(false);
    });

    it('returns true for rotating campaign after start date with items', () => {
      const campaign = makeCampaign({
        scheduleType: 'rotating',
        scheduleRules: {
          type: 'rotating',
          interval: 'weekly',
          items: ['b1', 'b2', 'b3'],
          startDate: '2026-03-01T00:00:00Z',
        },
      });
      expect(isCampaignActive(campaign, new Date('2026-03-10T12:00:00Z'))).toBe(true);
    });

    it('returns false for rotating campaign with no items', () => {
      const campaign = makeCampaign({
        scheduleType: 'rotating',
        scheduleRules: {
          type: 'rotating',
          interval: 'weekly',
          items: [],
          startDate: '2026-03-01T00:00:00Z',
        },
      });
      expect(isCampaignActive(campaign, new Date('2026-03-10T12:00:00Z'))).toBe(false);
    });
  });

  describe('resolveActiveCampaign', () => {
    it('returns null when no campaigns', () => {
      expect(resolveActiveCampaign([])).toBeNull();
    });

    it('returns null when no campaigns are active', () => {
      const campaign = makeCampaign({ status: 'completed' });
      expect(resolveActiveCampaign([campaign])).toBeNull();
    });

    it('returns matching campaign when active in date range', () => {
      const campaign = makeCampaign();
      const now = new Date('2026-03-15T12:00:00Z');
      expect(resolveActiveCampaign([campaign], now)?.id).toBe('c1');
    });

    it('prioritizes one_time over recurring', () => {
      const oneTime = makeCampaign({ id: 'ot' });
      const recurring = makeCampaign({
        id: 'rec',
        scheduleType: 'recurring',
        scheduleRules: { type: 'recurring', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
      });

      const now = new Date('2026-03-15T12:00:00Z');
      const result = resolveActiveCampaign([recurring, oneTime], now);
      expect(result?.id).toBe('ot');
    });

    it('prioritizes recurring over rotating', () => {
      const recurring = makeCampaign({
        id: 'rec',
        scheduleType: 'recurring',
        scheduleRules: { type: 'recurring', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
      });
      const rotating = makeCampaign({
        id: 'rot',
        scheduleType: 'rotating',
        scheduleRules: {
          type: 'rotating',
          interval: 'weekly',
          items: ['b1'],
          startDate: '2026-01-01',
        },
      });

      const now = new Date('2026-03-15T12:00:00Z');
      const result = resolveActiveCampaign([rotating, recurring], now);
      expect(result?.id).toBe('rec');
    });
  });

  describe('getRotatingIndex', () => {
    it('returns 0 for empty items', () => {
      expect(getRotatingIndex({ type: 'rotating', interval: 'weekly', items: [] })).toBe(0);
    });

    it('returns correct index based on weekly interval', () => {
      const rules = {
        type: 'rotating' as const,
        interval: 'weekly' as const,
        items: ['a', 'b', 'c'],
        startDate: '2026-03-01T00:00:00Z',
      };

      // Same day as start → 0
      expect(getRotatingIndex(rules, new Date('2026-03-01T12:00:00Z'))).toBe(0);

      // 7 days later → 1
      expect(getRotatingIndex(rules, new Date('2026-03-08T12:00:00Z'))).toBe(1);

      // 14 days later → 2
      expect(getRotatingIndex(rules, new Date('2026-03-15T12:00:00Z'))).toBe(2);

      // 21 days later → wraps to 0
      expect(getRotatingIndex(rules, new Date('2026-03-22T12:00:00Z'))).toBe(0);
    });

    it('returns correct index for daily interval', () => {
      const rules = {
        type: 'rotating' as const,
        interval: 'daily' as const,
        items: ['x', 'y'],
        startDate: '2026-03-01T00:00:00Z',
      };

      expect(getRotatingIndex(rules, new Date('2026-03-01T12:00:00Z'))).toBe(0);
      expect(getRotatingIndex(rules, new Date('2026-03-02T12:00:00Z'))).toBe(1);
      expect(getRotatingIndex(rules, new Date('2026-03-03T12:00:00Z'))).toBe(0);
    });
  });
});
