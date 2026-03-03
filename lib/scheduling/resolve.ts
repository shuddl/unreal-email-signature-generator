import type {
  CampaignRecord,
  OneTimeSchedule,
  RecurringSchedule,
  RotatingSchedule,
} from '../types/campaign';

/**
 * Given a list of campaigns and a reference date, returns the active campaign
 * (if any) that should be displayed. Most-specific schedule wins:
 * one_time > recurring > rotating.
 */
export function resolveActiveCampaign(
  campaigns: CampaignRecord[],
  now: Date = new Date()
): CampaignRecord | null {
  const activeCampaigns = campaigns.filter(
    (c) => c.status === 'active' || c.status === 'scheduled'
  );

  // Evaluate each campaign's schedule
  const matches = activeCampaigns.filter((c) => isCampaignActive(c, now));

  if (matches.length === 0) return null;

  // Priority: one_time > recurring > rotating
  const priority: Record<string, number> = { one_time: 3, recurring: 2, rotating: 1 };
  matches.sort((a, b) => (priority[b.scheduleType] ?? 0) - (priority[a.scheduleType] ?? 0));

  return matches[0];
}

/**
 * Checks if a campaign is active at the given time.
 */
export function isCampaignActive(campaign: CampaignRecord, now: Date = new Date()): boolean {
  const rules = campaign.scheduleRules;

  switch (rules.type) {
    case 'one_time':
      return isOneTimeActive(rules, now);
    case 'recurring':
      return isRecurringActive(rules, now);
    case 'rotating':
      return isRotatingActive(rules, now);
    default:
      return false;
  }
}

/**
 * For a rotating campaign, returns the index (0-based) of the current item.
 */
export function getRotatingIndex(rules: RotatingSchedule, now: Date = new Date()): number {
  if (!rules.items.length) return 0;

  const start = rules.startDate ? new Date(rules.startDate) : new Date(0);
  const elapsed = now.getTime() - start.getTime();
  const msPerDay = 86400000;

  let periodDays: number;
  switch (rules.interval) {
    case 'daily':
      periodDays = 1;
      break;
    case 'weekly':
      periodDays = 7;
      break;
    case 'monthly':
      periodDays = 30;
      break;
    default:
      periodDays = 7;
  }

  const periods = Math.floor(elapsed / (msPerDay * periodDays));
  return Math.abs(periods) % rules.items.length;
}

// ─── Private ────────────────────────────────────────────────────────────────

function isOneTimeActive(rules: OneTimeSchedule, now: Date): boolean {
  const start = new Date(rules.startDate);
  const end = new Date(rules.endDate);
  return now >= start && now <= end;
}

function isRecurringActive(rules: RecurringSchedule, now: Date): boolean {
  // Check date bounds if specified
  if (rules.startDate && now < new Date(rules.startDate)) return false;
  if (rules.endDate && now > new Date(rules.endDate)) return false;

  // Check day of week
  const dayOfWeek = now.getDay(); // 0=Sun
  return rules.daysOfWeek.includes(dayOfWeek);
}

function isRotatingActive(rules: RotatingSchedule, now: Date): boolean {
  if (!rules.items.length) return false;
  if (rules.startDate && now < new Date(rules.startDate)) return false;
  return true;
}
