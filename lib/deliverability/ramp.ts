// Send-volume ramp planner — the LEGITIMATE form of "mailbox warm-up".
//
// New domains and new mailboxes build sender reputation by gradually
// increasing real, wanted mail — not by joining fake-engagement warm-up
// networks (which violate Gmail/Outlook terms and poison the domain).
// This module generates a conservative ramp schedule an operator can
// actually follow.

export interface RampWeek {
  week: number;
  dailyTarget: number;
  guidance: string;
}

export interface RampPlan {
  weeks: RampWeek[];
  totalWeeks: number;
  notes: string[];
}

export interface RampInput {
  /** Emails/day the sender ultimately wants to reach. */
  targetDailyVolume: number;
  /** Age of the sending domain in days. Younger domains ramp slower. */
  domainAgeDays: number;
}

const MIN_START = 10;
const MAX_TARGET = 2000;

/**
 * Builds a week-by-week ramp: start at 10–50/day depending on domain
 * age, roughly double weekly, cap at the requested target. Pure and
 * deterministic for a given input.
 */
export function buildRampPlan(input: RampInput): RampPlan {
  const target = Math.max(MIN_START, Math.min(MAX_TARGET, Math.floor(input.targetDailyVolume)));
  const age = Math.max(0, Math.floor(input.domainAgeDays));

  // Older domains can start higher: brand-new 10/day, 30+ days 25/day,
  // 90+ days 50/day.
  const start = age >= 90 ? 50 : age >= 30 ? 25 : MIN_START;

  const weeks: RampWeek[] = [];
  let daily = Math.min(start, target);
  let week = 1;

  while (true) {
    const isFinal = daily >= target;
    weeks.push({
      week,
      dailyTarget: isFinal ? target : daily,
      guidance:
        week === 1
          ? 'Send only to your most engaged contacts — replies and opens teach providers this mail is wanted.'
          : isFinal
            ? 'At target volume. Watch bounce rate (<2%) and spam complaints (<0.1%); drop back a week if either spikes.'
            : 'Increase gradually. Pause the ramp for a week if bounces exceed 2% or any spam-folder placement appears.',
    });
    if (isFinal || week >= 12) break;
    daily = Math.min(target, daily * 2);
    week += 1;
  }

  return {
    weeks,
    totalWeeks: weeks.length,
    notes: [
      'Ramp with real mail to real recipients. Never use fake-engagement warm-up networks — they violate provider terms and lead to blacklisting.',
      'Fix SPF, DKIM, and DMARC before week one; authentication failures reset reputation progress.',
      'Keep content consistent during the ramp; sudden template changes look like a compromised account.',
    ],
  };
}
