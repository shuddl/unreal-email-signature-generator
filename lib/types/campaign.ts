export type CampaignStatus = 'draft' | 'scheduled' | 'active' | 'completed' | 'paused';

export type ContentType = 'banner' | 'announcement' | 'cta' | 'full_signature';

export type ScheduleType = 'one_time' | 'recurring' | 'rotating';

export type TargetScope = 'self' | 'team' | 'department' | 'org';

export interface OneTimeSchedule {
  type: 'one_time';
  startDate: string; // ISO 8601
  endDate: string;
}

export interface RecurringSchedule {
  type: 'recurring';
  daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  startDate?: string;
  endDate?: string;
}

export interface RotatingSchedule {
  type: 'rotating';
  interval: 'daily' | 'weekly' | 'monthly';
  items: string[]; // banner IDs or content IDs to rotate through
  startDate?: string;
}

export type ScheduleRules = OneTimeSchedule | RecurringSchedule | RotatingSchedule;

export interface CampaignRecord {
  id: string;
  name: string;
  description: string | null;
  contentType: ContentType;
  contentConfig: Record<string, unknown>;
  defaultContentConfig: Record<string, unknown> | null;
  scheduleType: ScheduleType;
  scheduleRules: ScheduleRules;
  targetScope: TargetScope;
  targetIds: string[];
  status: CampaignStatus;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignInput {
  name: string;
  description?: string;
  contentType: ContentType;
  contentConfig: Record<string, unknown>;
  defaultContentConfig?: Record<string, unknown>;
  scheduleType: ScheduleType;
  scheduleRules: ScheduleRules;
  targetScope?: TargetScope;
  timezone?: string;
}

export const CONTENT_TYPES: { value: ContentType; label: string }[] = [
  { value: 'banner', label: 'Banner Ad' },
  { value: 'announcement', label: 'Announcement Strip' },
  { value: 'cta', label: 'CTA Button' },
  { value: 'full_signature', label: 'Full Signature' },
];

export const SCHEDULE_TYPES: { value: ScheduleType; label: string; description: string }[] = [
  { value: 'one_time', label: 'One-Time', description: 'Start → End → Revert to default' },
  { value: 'recurring', label: 'Recurring', description: 'Specific days of the week' },
  { value: 'rotating', label: 'Rotating', description: 'Cycle through items on an interval' },
];
