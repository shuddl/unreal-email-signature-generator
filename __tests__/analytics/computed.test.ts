import { computeMetrics, type DailyPoint } from '../../lib/analytics/computed';

function series(points: [string, number, number][]): DailyPoint[] {
  return points.map(([day, opens, clicks]) => ({ day, opens, clicks }));
}

describe('computeMetrics', () => {
  it('computes CTR from totals', () => {
    const m = computeMetrics([], { opens: 200, clicks: 10 });
    expect(m.ctr).toBeCloseTo(0.05);
    expect(m.ctrLabel).toBe('5.0%');
  });

  it('CTR is 0 when there are no opens (no divide-by-zero)', () => {
    const m = computeMetrics([], { opens: 0, clicks: 0 });
    expect(m.ctr).toBe(0);
    expect(m.ctrLabel).toBe('0.0%');
  });

  it('positive trend when the second half outperforms the first', () => {
    const m = computeMetrics(
      series([
        ['2026-08-01', 10, 1],
        ['2026-08-02', 10, 1],
        ['2026-08-03', 20, 2],
        ['2026-08-04', 20, 2],
      ]),
      { opens: 60, clicks: 6 },
    );
    expect(m.openTrendPct).toBe(100);
    expect(m.clickTrendPct).toBe(100);
  });

  it('negative trend when engagement drops', () => {
    const m = computeMetrics(
      series([
        ['2026-08-01', 20, 4],
        ['2026-08-02', 20, 4],
        ['2026-08-03', 10, 1],
        ['2026-08-04', 10, 1],
      ]),
      { opens: 60, clicks: 10 },
    );
    expect(m.openTrendPct).toBe(-50);
    expect(m.clickTrendPct).toBe(-75);
  });

  it('trend is 0 with fewer than 4 data points', () => {
    const m = computeMetrics(series([['2026-08-01', 5, 1], ['2026-08-02', 50, 10]]), {
      opens: 55,
      clicks: 11,
    });
    expect(m.openTrendPct).toBe(0);
  });

  it('trend from a zero first half reports 100% when second half has activity', () => {
    const m = computeMetrics(
      series([
        ['2026-08-01', 0, 0],
        ['2026-08-02', 0, 0],
        ['2026-08-03', 10, 2],
        ['2026-08-04', 10, 2],
      ]),
      { opens: 20, clicks: 4 },
    );
    expect(m.openTrendPct).toBe(100);
  });

  it('identifies the best weekday with a full week of data', () => {
    // 2026-08-03 is a Monday. Give Monday the highest opens.
    const m = computeMetrics(
      series([
        ['2026-08-03', 50, 5], // Mon
        ['2026-08-04', 10, 1], // Tue
        ['2026-08-05', 10, 1], // Wed
        ['2026-08-06', 10, 1], // Thu
        ['2026-08-07', 10, 1], // Fri
        ['2026-08-08', 2, 0], // Sat
        ['2026-08-09', 2, 0], // Sun
      ]),
      { opens: 94, clicks: 9 },
    );
    expect(m.bestWeekdayLabel).toBe('Monday');
  });

  it('bestWeekday is null with under a week of data or all-zero opens', () => {
    const short = computeMetrics(series([['2026-08-03', 50, 5]]), { opens: 50, clicks: 5 });
    expect(short.bestWeekday).toBeNull();

    const zero = computeMetrics(
      series([
        ['2026-08-03', 0, 0],
        ['2026-08-04', 0, 0],
        ['2026-08-05', 0, 0],
        ['2026-08-06', 0, 0],
        ['2026-08-07', 0, 0],
        ['2026-08-08', 0, 0],
        ['2026-08-09', 0, 0],
      ]),
      { opens: 0, clicks: 0 },
    );
    expect(zero.bestWeekday).toBeNull();
  });

  it('grades 5%+ CTR with rising clicks as HOT', () => {
    const m = computeMetrics(
      series([
        ['2026-08-01', 100, 4],
        ['2026-08-02', 100, 4],
        ['2026-08-03', 100, 8],
        ['2026-08-04', 100, 8],
      ]),
      { opens: 400, clicks: 24 },
    );
    expect(m.engagementScore).toBeGreaterThanOrEqual(70);
    expect(m.engagementGrade).toBe('HOT');
  });

  it('grades zero engagement as COLD', () => {
    const m = computeMetrics([], { opens: 0, clicks: 0 });
    expect(m.engagementGrade).toBe('COLD');
  });

  it('engagement score stays within 0-100', () => {
    const max = computeMetrics(
      series([
        ['2026-08-01', 10, 0],
        ['2026-08-02', 10, 0],
        ['2026-08-03', 10, 100],
        ['2026-08-04', 10, 100],
      ]),
      { opens: 40, clicks: 200 },
    );
    expect(max.engagementScore).toBeLessThanOrEqual(100);
    expect(max.engagementScore).toBeGreaterThanOrEqual(0);
  });
});
