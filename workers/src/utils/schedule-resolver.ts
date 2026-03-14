/**
 * Worker-side schedule resolver.
 * Given a list of campaign rows, resolves which banner should be shown at the current time.
 */

export interface CampaignRow {
  id: string;
  content_type: string;
  content_config: { bannerId?: string } & Record<string, unknown>;
  schedule_type: string;
  schedule_rules: Record<string, unknown>;
  status: string;
}

interface ScheduleResult {
  campaignId: string;
  bannerId: string | null;
}

export function resolveScheduledBanner(
  campaigns: CampaignRow[],
  now: Date = new Date()
): ScheduleResult | null {
  const active = campaigns.filter(
    (c) =>
      c.content_type === 'banner' && (c.status === 'active' || c.status === 'scheduled')
  );

  // Priority: one_time > recurring > rotating
  const priority: Record<string, number> = { one_time: 3, recurring: 2, rotating: 1 };
  active.sort((a, b) => (priority[b.schedule_type] ?? 0) - (priority[a.schedule_type] ?? 0));

  for (const campaign of active) {
    if (isActive(campaign.schedule_type, campaign.schedule_rules, now)) {
      return {
        campaignId: campaign.id,
        bannerId: campaign.content_config.bannerId ?? null,
      };
    }
  }

  return null;
}

function isActive(
  scheduleType: string,
  rules: Record<string, unknown>,
  now: Date
): boolean {
  switch (scheduleType) {
    case 'one_time': {
      const start = new Date(rules.startDate as string);
      const end = new Date(rules.endDate as string);
      return now >= start && now <= end;
    }
    case 'recurring': {
      if (rules.startDate && now < new Date(rules.startDate as string)) return false;
      if (rules.endDate && now > new Date(rules.endDate as string)) return false;
      const days = (rules.daysOfWeek as number[]) ?? [];
      return days.includes(now.getDay());
    }
    case 'rotating': {
      if (rules.startDate && now < new Date(rules.startDate as string)) return false;
      const items = (rules.items as string[]) ?? [];
      return items.length > 0;
    }
    default:
      return false;
  }
}
