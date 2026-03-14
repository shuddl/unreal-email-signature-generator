export type InsightType = 'win' | 'warning' | 'opportunity' | 'action';
export type Period = '7d' | '30d';

export interface InsightRecord {
  id: string;
  type: InsightType;
  title: string;
  description: string;
  priority: number;
  suggestedAction?: string;
}

const VALID_INSIGHT_TYPES: InsightType[] = ['win', 'warning', 'opportunity', 'action'];

export function parseInsightsPeriod(body: unknown): { period: Period; days: number } {
  const periodValue =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).period
      : undefined;

  const period: Period = periodValue === '7d' ? '7d' : '30d';
  return { period, days: period === '7d' ? 7 : 30 };
}

export function parseAiInsights(
  aiText: string,
  idGenerator: () => string = () => crypto.randomUUID()
): InsightRecord[] | null {
  try {
    const parsed = JSON.parse(aiText.trim()) as { insights?: unknown };
    if (!Array.isArray(parsed.insights) || parsed.insights.length === 0) {
      return null;
    }

    const normalized = parsed.insights.slice(0, 5).map((ins) => {
      const row = (ins ?? {}) as Record<string, unknown>;
      const type = VALID_INSIGHT_TYPES.includes(row.type as InsightType)
        ? (row.type as InsightType)
        : 'action';

      return {
        id: idGenerator(),
        type,
        title: String(row.title ?? '').slice(0, 80),
        description: String(row.description ?? '').slice(0, 300),
        priority: Math.min(10, Math.max(1, Number(row.priority) || 5)),
        suggestedAction: row.suggestedAction
          ? String(row.suggestedAction).slice(0, 120)
          : undefined,
      };
    });

    normalized.sort((a, b) => b.priority - a.priority);
    return normalized;
  } catch {
    return null;
  }
}
