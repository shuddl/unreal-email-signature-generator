import { buildRampPlan } from '../../lib/deliverability/ramp';

describe('buildRampPlan', () => {
  it('brand-new domain starts at 10/day', () => {
    const plan = buildRampPlan({ targetDailyVolume: 200, domainAgeDays: 0 });
    expect(plan.weeks[0].dailyTarget).toBe(10);
  });

  it('30+ day domain starts at 25/day', () => {
    const plan = buildRampPlan({ targetDailyVolume: 200, domainAgeDays: 45 });
    expect(plan.weeks[0].dailyTarget).toBe(25);
  });

  it('90+ day domain starts at 50/day', () => {
    const plan = buildRampPlan({ targetDailyVolume: 200, domainAgeDays: 120 });
    expect(plan.weeks[0].dailyTarget).toBe(50);
  });

  it('roughly doubles weekly and ends exactly at the target', () => {
    const plan = buildRampPlan({ targetDailyVolume: 200, domainAgeDays: 0 });
    const targets = plan.weeks.map((w) => w.dailyTarget);
    expect(targets).toEqual([10, 20, 40, 80, 160, 200]);
    expect(plan.totalWeeks).toBe(6);
  });

  it('a target below the starting volume produces a single week', () => {
    const plan = buildRampPlan({ targetDailyVolume: 10, domainAgeDays: 120 });
    expect(plan.totalWeeks).toBe(1);
    expect(plan.weeks[0].dailyTarget).toBe(10);
  });

  it('caps the target at 2000/day', () => {
    const plan = buildRampPlan({ targetDailyVolume: 50000, domainAgeDays: 0 });
    const final = plan.weeks[plan.weeks.length - 1];
    expect(final.dailyTarget).toBe(2000);
  });

  it('caps the schedule at 12 weeks', () => {
    const plan = buildRampPlan({ targetDailyVolume: 2000, domainAgeDays: 0 });
    expect(plan.totalWeeks).toBeLessThanOrEqual(12);
  });

  it('clamps nonsense inputs instead of throwing', () => {
    const plan = buildRampPlan({ targetDailyVolume: -5, domainAgeDays: -10 });
    expect(plan.weeks[0].dailyTarget).toBe(10);
    expect(plan.totalWeeks).toBe(1);
  });

  it('every plan carries the no-fake-warmup policy note', () => {
    const plan = buildRampPlan({ targetDailyVolume: 100, domainAgeDays: 0 });
    expect(plan.notes.some((n) => /fake-engagement/i.test(n))).toBe(true);
  });

  it('week 1 guidance targets engaged contacts; final week covers monitoring thresholds', () => {
    const plan = buildRampPlan({ targetDailyVolume: 100, domainAgeDays: 0 });
    expect(plan.weeks[0].guidance).toMatch(/engaged/i);
    expect(plan.weeks[plan.weeks.length - 1].guidance).toMatch(/bounce|target/i);
  });
});
