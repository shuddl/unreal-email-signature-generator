export interface BannerMetric {
  prompt: string;
  impressions: number;
  clicks: number;
}

export interface LinkMetric {
  url: string;
  label: string | null;
  clicks: number;
}

export interface DigestStats {
  period: string;
  signatureCount: number;
  activeBanners: number;
  totalImpressions: number;
  totalClicks: number;
  overallCtr: number;
  topBanners: Array<BannerMetric & { ctr: number }>;
  topLinks: LinkMetric[];
}

export interface BuildDigestStatsInput {
  period: string;
  signatureCount: number;
  activeBanners: number;
  bannerMetrics: BannerMetric[];
  linkMetrics: LinkMetric[];
}

export interface BatchDeliveryResult {
  userId: string;
  status: 'sent' | 'skipped' | 'error';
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

export function wantsWeeklyDigest(notificationPreferences: unknown): boolean {
  if (
    notificationPreferences === null ||
    notificationPreferences === undefined ||
    typeof notificationPreferences !== 'object' ||
    Array.isArray(notificationPreferences)
  ) {
    return true;
  }

  const value = (notificationPreferences as Record<string, unknown>).weekly_digest;
  return value !== false;
}

export function buildDigestStats({
  period,
  signatureCount,
  activeBanners,
  bannerMetrics,
  linkMetrics,
}: BuildDigestStatsInput): DigestStats {
  const totalImpressions = bannerMetrics.reduce((sum, banner) => sum + banner.impressions, 0);
  const totalClicks = bannerMetrics.reduce((sum, banner) => sum + banner.clicks, 0);
  const overallCtr =
    totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 10000) / 100 : 0;

  return {
    period,
    signatureCount,
    activeBanners,
    totalImpressions,
    totalClicks,
    overallCtr,
    topBanners: [...bannerMetrics]
      .filter((banner) => banner.impressions > 0)
      .sort((left, right) => right.clicks / right.impressions - left.clicks / left.impressions)
      .slice(0, 3)
      .map((banner) => ({
        prompt: banner.prompt.slice(0, 50),
        impressions: banner.impressions,
        clicks: banner.clicks,
        ctr:
          banner.impressions > 0
            ? Math.round((banner.clicks / banner.impressions) * 10000) / 100
            : 0,
      })),
    topLinks: [...linkMetrics].sort((left, right) => right.clicks - left.clicks).slice(0, 5),
  };
}

export function buildDigestNotification(digest: DigestStats) {
  return {
    type: 'weekly_report' as const,
    title: 'Weekly digest is ready',
    body: `${digest.totalClicks} clicks from ${digest.totalImpressions} impressions across ${digest.signatureCount} signature${digest.signatureCount === 1 ? '' : 's'}. CTR: ${digest.overallCtr}%.`,
    actionUrl: '/analytics',
  };
}

export function summarizeBatchResults(results: BatchDeliveryResult[]) {
  return {
    sent: results.filter((result) => result.status === 'sent').length,
    skipped: results.filter((result) => result.status === 'skipped').length,
    errors: results.filter((result) => result.status === 'error').length,
  };
}

export function buildDigestEmailPayload(email: string, period: string, html: string) {
  return {
    from: 'Email Siggy <noreply@emailsiggy.com>',
    to: [email],
    subject: `Weekly Digest: ${period}`,
    html,
  };
}
