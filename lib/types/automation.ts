export type AutomationRuleType =
  | 'low_ctr_alert'
  | 'high_performer_push'
  | 'ab_auto_winner'
  | 'stale_alert'
  | 'dead_link_alert'
  | 'weekly_team_report'
  | 'seasonal_suggest';

export interface AutomationRuleConfig {
  /** Minimum impressions before rule triggers (low_ctr_alert, ab_auto_winner) */
  minImpressions?: number;
  /** CTR threshold percentage (low_ctr_alert, high_performer_push) */
  ctrThreshold?: number;
  /** Days to evaluate (low_ctr_alert, high_performer_push, dead_link_alert) */
  lookbackDays?: number;
  /** Days since last update (stale_alert) */
  staleDays?: number;
  /** Day of week for report (weekly_team_report) 0=Sun */
  reportDay?: number;
  /** Hour of day UTC for report (weekly_team_report) */
  reportHour?: number;
}

export interface AutomationRuleRecord {
  id: string;
  ruleType: AutomationRuleType;
  config: AutomationRuleConfig;
  isActive: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface CreateAutomationRuleInput {
  ruleType: AutomationRuleType;
  config?: AutomationRuleConfig;
}

/** Human-readable metadata for each rule type */
export const AUTOMATION_RULES: {
  type: AutomationRuleType;
  label: string;
  description: string;
  defaultConfig: AutomationRuleConfig;
}[] = [
  {
    type: 'low_ctr_alert',
    label: 'Low CTR Alert',
    description: 'Notify when banner CTR drops below threshold over 7 days',
    defaultConfig: { ctrThreshold: 1, lookbackDays: 7, minImpressions: 100 },
  },
  {
    type: 'high_performer_push',
    label: 'High Performer Push',
    description: 'Alert when a banner exceeds CTR threshold for team promotion',
    defaultConfig: { ctrThreshold: 5, lookbackDays: 7 },
  },
  {
    type: 'ab_auto_winner',
    label: 'A/B Auto-Winner',
    description: 'Auto-promote winning variant after statistical significance',
    defaultConfig: { minImpressions: 500 },
  },
  {
    type: 'stale_alert',
    label: 'Stale Signature Alert',
    description: 'Remind to refresh signatures not updated in 90 days',
    defaultConfig: { staleDays: 90 },
  },
  {
    type: 'dead_link_alert',
    label: 'Dead Link Detection',
    description: 'Flag links with zero clicks over 30 days',
    defaultConfig: { lookbackDays: 30 },
  },
  {
    type: 'weekly_team_report',
    label: 'Weekly Report',
    description: 'Send weekly performance digest every Monday at 9 AM',
    defaultConfig: { reportDay: 1, reportHour: 9 },
  },
  {
    type: 'seasonal_suggest',
    label: 'Seasonal Suggestions',
    description: 'Suggest holiday and seasonal banners 2 weeks before events',
    defaultConfig: {},
  },
];

/**
 * Rule types the evaluate-automations edge function actually evaluates.
 * `ab_auto_winner` and `weekly_team_report` have catalogue entries but no
 * evaluator yet — a rule of those types would be stored and never fire.
 * Kept in lockstep with the edge function by
 * __tests__/automations/rule-evaluator-parity.test.ts.
 */
export const EVALUATED_RULE_TYPES: readonly AutomationRuleType[] = [
  'low_ctr_alert',
  'high_performer_push',
  'stale_alert',
  'dead_link_alert',
  'seasonal_suggest',
];

/** Rules a user may add: only those with a working evaluator. */
export const SELECTABLE_AUTOMATION_RULES = AUTOMATION_RULES.filter((rule) =>
  EVALUATED_RULE_TYPES.includes(rule.type)
);
