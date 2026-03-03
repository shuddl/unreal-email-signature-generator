import type {
  CampaignRecord,
  CampaignStatus,
  ContentType,
  ScheduleType,
  TargetScope,
  OneTimeSchedule,
  RecurringSchedule,
  RotatingSchedule,
  ScheduleRules,
  CreateCampaignInput,
} from '../../lib/types/campaign';
import { CONTENT_TYPES, SCHEDULE_TYPES } from '../../lib/types/campaign';

describe('Campaign types', () => {
  it('CampaignRecord has required shape', () => {
    const campaign: CampaignRecord = {
      id: 'c1',
      name: 'Holiday Sale',
      description: 'End of year promotion',
      contentType: 'banner',
      contentConfig: { bannerId: 'b1' },
      defaultContentConfig: null,
      scheduleType: 'one_time',
      scheduleRules: { type: 'one_time', startDate: '2026-12-15', endDate: '2026-12-31' },
      targetScope: 'self',
      targetIds: [],
      status: 'scheduled',
      timezone: 'America/New_York',
      createdAt: '2026-03-03T00:00:00Z',
      updatedAt: '2026-03-03T00:00:00Z',
    };
    expect(campaign.id).toBe('c1');
    expect(campaign.name).toBe('Holiday Sale');
    expect(campaign.status).toBe('scheduled');
  });

  it('supports all schedule types', () => {
    const oneTime: OneTimeSchedule = {
      type: 'one_time',
      startDate: '2026-03-15',
      endDate: '2026-03-31',
    };
    const recurring: RecurringSchedule = { type: 'recurring', daysOfWeek: [1, 2, 3, 4, 5] };
    const rotating: RotatingSchedule = {
      type: 'rotating',
      interval: 'weekly',
      items: ['b1', 'b2'],
    };

    expect(oneTime.type).toBe('one_time');
    expect(recurring.daysOfWeek).toHaveLength(5);
    expect(rotating.items).toHaveLength(2);
  });

  it('CONTENT_TYPES has 4 types', () => {
    expect(CONTENT_TYPES).toHaveLength(4);
    expect(CONTENT_TYPES.map((t) => t.value)).toEqual([
      'banner',
      'announcement',
      'cta',
      'full_signature',
    ]);
  });

  it('SCHEDULE_TYPES has 3 types', () => {
    expect(SCHEDULE_TYPES).toHaveLength(3);
    expect(SCHEDULE_TYPES.map((t) => t.value)).toEqual(['one_time', 'recurring', 'rotating']);
  });

  it('CreateCampaignInput has required fields', () => {
    const input: CreateCampaignInput = {
      name: 'Test Campaign',
      contentType: 'banner',
      contentConfig: { bannerId: 'b1' },
      scheduleType: 'one_time',
      scheduleRules: { type: 'one_time', startDate: '2026-04-01', endDate: '2026-04-30' },
    };
    expect(input.name).toBe('Test Campaign');
    expect(input.scheduleRules.type).toBe('one_time');
  });

  it('CampaignStatus covers all states', () => {
    const statuses: CampaignStatus[] = ['draft', 'scheduled', 'active', 'completed', 'paused'];
    expect(statuses).toHaveLength(5);
  });
});
