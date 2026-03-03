import type {
  NotificationType,
  NotificationRecord,
  CreateNotificationInput,
} from '../../lib/types/notification';

describe('Notification Types', () => {
  it('NotificationRecord type-checks correctly', () => {
    const record: NotificationRecord = {
      id: 'n-1',
      type: 'low_ctr',
      title: 'Low CTR Alert',
      body: 'Banner performance is below threshold',
      actionUrl: '/banners',
      isRead: false,
      createdAt: '2026-03-01T00:00:00Z',
    };
    expect(record.type).toBe('low_ctr');
    expect(record.isRead).toBe(false);
  });

  it('NotificationRecord supports all notification types', () => {
    const types: NotificationType[] = [
      'low_ctr',
      'high_performer',
      'ab_winner',
      'stale_signature',
      'dead_link',
      'weekly_report',
      'seasonal_banner',
      'system',
    ];
    expect(types).toHaveLength(8);
  });

  it('NotificationRecord allows null body and actionUrl', () => {
    const record: NotificationRecord = {
      id: 'n-2',
      type: 'system',
      title: 'System Update',
      body: null,
      actionUrl: null,
      isRead: true,
      createdAt: '2026-03-01T00:00:00Z',
    };
    expect(record.body).toBeNull();
    expect(record.actionUrl).toBeNull();
  });

  it('CreateNotificationInput allows optional fields', () => {
    const input: CreateNotificationInput = {
      type: 'weekly_report',
      title: 'Weekly Report Ready',
    };
    expect(input.body).toBeUndefined();
    expect(input.actionUrl).toBeUndefined();
  });
});
