// Pure evaluation logic for the two automation rules that need more than
// a single-table threshold check. No Deno/URL imports: Jest imports this
// file directly, so these tests exercise the code the function runs.

export interface AutomationNotification {
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  action_url: string | null;
}

export interface AbBanner {
  id: string;
  user_id: string | null;
  ab_test_id: string | null;
  ab_variant: string | null;
  impressions: number | null;
  clicks: number | null;
  is_active: boolean | null;
}

const DEFAULT_AB_MIN_IMPRESSIONS = 500;

/**
 * A/B tests ready to be handed to resolve_ab_winner: owned by this user,
 * with an active A and an active B that each reached the impression floor.
 * Ownership is checked here, not left to RLS, because org members can read
 * org banners they do not own and the RPC runs with the service role.
 */
export function eligibleAbTests(
  banners: AbBanner[],
  userId: string,
  minImpressions: number | undefined
): string[] {
  const floor = Math.max(1, minImpressions ?? DEFAULT_AB_MIN_IMPRESSIONS);
  const byTest = new Map<string, { a: boolean; b: boolean }>();

  for (const banner of banners) {
    if (!banner.ab_test_id || banner.user_id !== userId || !banner.is_active) continue;
    if ((banner.impressions ?? 0) < floor) continue;
    const entry = byTest.get(banner.ab_test_id) ?? { a: false, b: false };
    if (banner.ab_variant === 'A') entry.a = true;
    if (banner.ab_variant === 'B') entry.b = true;
    byTest.set(banner.ab_test_id, entry);
  }

  return [...byTest.entries()].filter(([, v]) => v.a && v.b).map(([id]) => id);
}

export function abWinnerNotification(
  userId: string,
  resolvedCount: number
): AutomationNotification | null {
  if (resolvedCount <= 0) return null;
  return {
    user_id: userId,
    type: 'ab_winner',
    title:
      resolvedCount === 1
        ? 'An A/B test has a winner'
        : `${resolvedCount} A/B tests have winners`,
    body: 'The winning banner is now shown to everyone and the losing variant was turned off.',
    action_url: '/banners',
  };
}

const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

/**
 * Weekly report is due on the configured UTC weekday at or after the
 * configured UTC hour, at most once per week. The six-day guard (rather
 * than seven) tolerates a run that lands a little earlier in the hour
 * than the previous week's.
 */
export function isWeeklyReportDue(
  config: { reportDay?: number; reportHour?: number },
  now: Date,
  lastTriggeredAt: string | null
): boolean {
  const reportDay = config.reportDay ?? 1;
  const reportHour = config.reportHour ?? 9;
  if (now.getUTCDay() !== reportDay) return false;
  if (now.getUTCHours() < reportHour) return false;
  if (!lastTriggeredAt) return true;
  const last = new Date(lastTriggeredAt).getTime();
  if (Number.isNaN(last)) return true;
  return now.getTime() - last >= SIX_DAYS_MS;
}

export function buildWeeklyReport(
  userId: string,
  banners: { impressions: number | null; clicks: number | null; is_active: boolean | null }[],
  links: { label: string | null; destination_url: string; clicks: number | null }[]
): AutomationNotification {
  const active = banners.filter((b) => b.is_active);
  const impressions = active.reduce((sum, b) => sum + (b.impressions ?? 0), 0);
  const bannerClicks = active.reduce((sum, b) => sum + (b.clicks ?? 0), 0);
  const linkClicks = links.reduce((sum, l) => sum + (l.clicks ?? 0), 0);
  const ctr = impressions > 0 ? ((bannerClicks / impressions) * 100).toFixed(1) : '0.0';

  const top = [...links].sort((a, b) => (b.clicks ?? 0) - (a.clicks ?? 0))[0];
  const topLine =
    top && (top.clicks ?? 0) > 0
      ? ` Top link: ${(top.label || top.destination_url).slice(0, 60)} (${top.clicks} clicks).`
      : '';

  return {
    user_id: userId,
    type: 'weekly_report',
    title: 'Your weekly signature report',
    body:
      `${active.length} active banner${active.length === 1 ? '' : 's'}, ` +
      `${impressions} impressions, ${ctr}% banner CTR, ${linkClicks} link clicks to date.` +
      topLine,
    action_url: '/analytics',
  };
}
