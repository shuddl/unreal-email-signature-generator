import {
  AUTOMATION_RULES,
  type AutomationRuleType,
  type AutomationRuleConfig,
  type AutomationRuleRecord,
  type CreateAutomationRuleInput,
} from '../../lib/types/automation';

describe('Automation Types', () => {
  it('defines 7 automation rule types', () => {
    expect(AUTOMATION_RULES).toHaveLength(7);
  });

  it('each rule has required metadata fields', () => {
    for (const rule of AUTOMATION_RULES) {
      expect(typeof rule.type).toBe('string');
      expect(typeof rule.label).toBe('string');
      expect(typeof rule.description).toBe('string');
      expect(rule.defaultConfig).toBeDefined();
    }
  });

  it('rule types are unique', () => {
    const types = AUTOMATION_RULES.map((r) => r.type);
    expect(new Set(types).size).toBe(types.length);
  });

  it('low_ctr_alert has expected defaults', () => {
    const rule = AUTOMATION_RULES.find((r) => r.type === 'low_ctr_alert');
    expect(rule).toBeDefined();
    expect(rule!.defaultConfig.ctrThreshold).toBe(1);
    expect(rule!.defaultConfig.lookbackDays).toBe(7);
    expect(rule!.defaultConfig.minImpressions).toBe(100);
  });

  it('stale_alert has 90-day default', () => {
    const rule = AUTOMATION_RULES.find((r) => r.type === 'stale_alert');
    expect(rule!.defaultConfig.staleDays).toBe(90);
  });

  it('weekly_team_report defaults to Monday 9am', () => {
    const rule = AUTOMATION_RULES.find((r) => r.type === 'weekly_team_report');
    expect(rule!.defaultConfig.reportDay).toBe(1);
    expect(rule!.defaultConfig.reportHour).toBe(9);
  });

  it('AutomationRuleRecord type-checks correctly', () => {
    const record: AutomationRuleRecord = {
      id: 'rule-1',
      ruleType: 'low_ctr_alert',
      config: { ctrThreshold: 2, lookbackDays: 14, minImpressions: 200 },
      isActive: true,
      lastTriggeredAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(record.ruleType).toBe('low_ctr_alert');
    expect(record.isActive).toBe(true);
  });

  it('CreateAutomationRuleInput allows optional config', () => {
    const input: CreateAutomationRuleInput = {
      ruleType: 'seasonal_suggest',
    };
    expect(input.config).toBeUndefined();
  });
});
