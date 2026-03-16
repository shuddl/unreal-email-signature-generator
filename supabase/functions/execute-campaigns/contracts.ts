export type ExecutionAction = 'executed' | 'skipped' | 'error';

export interface ExecutionResultLike {
  action: ExecutionAction;
}

export interface RotationRulesLike {
  interval: 'daily' | 'weekly' | 'monthly';
}

export function isAuthorizedServiceInvocation(
  authHeader: string | null,
  serviceRoleKey: string,
  cronSecret?: string | null,
): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 && (token === serviceRoleKey || (!!cronSecret && token === cronSecret));
}

export function summarizeExecutionResults(results: ExecutionResultLike[]) {
  return {
    executed: results.filter((r) => r.action === 'executed').length,
    skipped: results.filter((r) => r.action === 'skipped').length,
    errors: results.filter((r) => r.action === 'error').length,
  };
}

/**
 * Get day of week (0=Sun..6=Sat) in a given timezone.
 */
export function getDayOfWeekInTimezone(date: Date, timezone: string): number {
  try {
    const formatted = date.toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: timezone,
    });

    const dayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    return dayMap[formatted] ?? date.getDay();
  } catch {
    // Invalid timezone: fallback to UTC
    return date.getUTCDay();
  }
}

/**
 * Rotation cadence check for hourly cron execution.
 */
export function checkRotationInterval(rules: RotationRulesLike, now: Date): boolean {
  const hour = now.getUTCHours();

  switch (rules.interval) {
    case 'daily':
      return hour === 0;
    case 'weekly':
      return now.getUTCDay() === 1 && hour === 0;
    case 'monthly':
      return now.getUTCDate() === 1 && hour === 0;
    default:
      return false;
  }
}
