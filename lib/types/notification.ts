export type NotificationType =
  | 'low_ctr'
  | 'high_performer'
  | 'ab_winner'
  | 'stale_signature'
  | 'dead_link'
  | 'weekly_report'
  | 'seasonal_banner'
  | 'campaign_executed'
  | 'integration_result'
  | 'plan_change'
  | 'system';

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  body?: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
}
