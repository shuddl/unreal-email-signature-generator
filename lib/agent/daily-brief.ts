export interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

export interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[]; // max 5
  topSignatureVariant: string | null;
  recommendedAction: string | null;
}

export function generateDailyBrief(data: {
  clicksLast24h: number;
  clicksPrev24h: number;
  topVariantName: string | null;
  openRate: number | null;
  pendingTasks: number;
}): DailyBrief {
  const bullets: BriefBullet[] = [];
  const delta = data.clicksLast24h - data.clicksPrev24h;

  // Click delta bullet
  if (delta > 0) {
    bullets.push({
      type: 'win',
      text: `Signature clicks up ${delta} vs yesterday`,
      metric: 'clicks',
      delta,
    });
  } else if (delta < 0) {
    bullets.push({
      type: 'loss',
      text: `Signature clicks down ${Math.abs(delta)} vs yesterday`,
      metric: 'clicks',
      delta,
    });
  }

  // Zero clicks setup prompt
  if (data.clicksLast24h === 0 && data.clicksPrev24h === 0) {
    bullets.push({
      type: 'action',
      text: 'Set up your first tracked signature CTA to start measuring clicks',
    });
  }

  // Open rate bullets
  if (data.openRate !== null && data.openRate > 0.3) {
    bullets.push({
      type: 'win',
      text: 'Open rate above 30% — strong engagement',
      metric: 'openRate',
    });
  } else if (data.openRate !== null && data.openRate < 0.1) {
    bullets.push({
      type: 'loss',
      text: 'Open rate under 10% — consider updating subject lines',
      metric: 'openRate',
    });
  }

  // Top variant bullet
  if (data.topVariantName) {
    bullets.push({ type: 'change', text: `Top performing variant: ${data.topVariantName}` });
  }

  // Pending tasks bullet
  if (data.pendingTasks > 0) {
    bullets.push({ type: 'action', text: `${data.pendingTasks} tasks waiting for your approval` });
  }

  // Fallback nudge if still sparse
  if (bullets.length < 3) {
    bullets.push({ type: 'action', text: 'Create a new signature variant to A/B test your CTA' });
  }

  return {
    generatedAt: new Date().toISOString(),
    bullets: bullets.slice(0, 5),
    topSignatureVariant: data.topVariantName,
    recommendedAction: bullets.find((b) => b.type === 'action')?.text ?? null,
  };
}
