// Pure, client-side derived metrics over the analytics summary.
// The edge function returns raw counts; opinions (CTR, trends,
// engagement grade, best send window) are computed here so they are
// unit-testable and tunable without a redeploy.

export interface DailyPoint {
  day: string; // ISO date
  opens: number;
  clicks: number;
}

export interface ComputedMetrics {
  /** Click-through rate over the period: clicks / opens (0 when no opens). */
  ctr: number;
  /** CTR formatted as a percentage string, e.g. "4.2%". */
  ctrLabel: string;
  /** Percent change of opens, second half of the period vs first half. */
  openTrendPct: number;
  /** Percent change of clicks, second half vs first half. */
  clickTrendPct: number;
  /** Weekday (0=Sun..6=Sat) with the highest average opens, or null. */
  bestWeekday: number | null;
  bestWeekdayLabel: string | null;
  /** 0–100 engagement score blending CTR and trend. */
  engagementScore: number;
  engagementGrade: 'HOT' | 'WARM' | 'COOL' | 'COLD';
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pctChange(before: number, after: number): number {
  if (before === 0) return after > 0 ? 100 : 0;
  return Math.round(((after - before) / before) * 100);
}

export function computeMetrics(series: DailyPoint[], totals: { opens: number; clicks: number }): ComputedMetrics {
  const ctr = totals.opens > 0 ? totals.clicks / totals.opens : 0;
  const ctrLabel = `${(ctr * 100).toFixed(1)}%`;

  // Trend: compare the second half of the window with the first half.
  const mid = Math.floor(series.length / 2);
  const first = series.slice(0, mid);
  const second = series.slice(mid);
  const sum = (points: DailyPoint[], key: 'opens' | 'clicks') =>
    points.reduce((acc, p) => acc + p[key], 0);

  const openTrendPct = series.length >= 4 ? pctChange(sum(first, 'opens'), sum(second, 'opens')) : 0;
  const clickTrendPct =
    series.length >= 4 ? pctChange(sum(first, 'clicks'), sum(second, 'clicks')) : 0;

  // Best weekday by average opens (needs at least a week of data).
  let bestWeekday: number | null = null;
  if (series.length >= 7) {
    const byDay = new Map<number, { total: number; count: number }>();
    for (const p of series) {
      const date = new Date(`${p.day}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) continue;
      const wd = date.getUTCDay();
      const entry = byDay.get(wd) ?? { total: 0, count: 0 };
      entry.total += p.opens;
      entry.count += 1;
      byDay.set(wd, entry);
    }
    let bestAvg = -1;
    for (const [wd, { total, count }] of byDay) {
      const avg = total / count;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestWeekday = wd;
      }
    }
    // All-zero data → no meaningful best day.
    if (bestAvg <= 0) bestWeekday = null;
  }

  // Engagement score: CTR carries most of the weight; a positive trend
  // adds a bounded bonus. Industry email CTR reference: ~2% is average,
  // 5%+ is strong for signature links.
  const ctrComponent = Math.min(70, Math.round((ctr / 0.05) * 70));
  const trendComponent = Math.max(-15, Math.min(30, Math.round(clickTrendPct / 4)));
  const engagementScore = Math.max(0, Math.min(100, ctrComponent + trendComponent));

  const engagementGrade =
    engagementScore >= 70 ? 'HOT' : engagementScore >= 40 ? 'WARM' : engagementScore >= 15 ? 'COOL' : 'COLD';

  return {
    ctr,
    ctrLabel,
    openTrendPct,
    clickTrendPct,
    bestWeekday,
    bestWeekdayLabel: bestWeekday === null ? null : WEEKDAYS[bestWeekday],
    engagementScore,
    engagementGrade,
  };
}
