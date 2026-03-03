import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const resendKey = Deno.env.get('RESEND_API_KEY');

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Gather last 7 days of stats
    const since = new Date();
    since.setDate(since.getDate() - 7);

    const { data: signatures } = await userClient
      .from('signatures')
      .select('id, name');

    const signatureIds = (signatures ?? []).map((s: { id: string }) => s.id);

    if (signatureIds.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: 'No signatures to report on' }),
        { headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      );
    }

    const { data: banners } = await userClient
      .from('banners')
      .select('id, prompt, impressions, clicks, is_active')
      .in('signature_id', signatureIds);

    const { data: links } = await userClient
      .from('tracked_links')
      .select('id, destination_url, label, clicks')
      .in('signature_id', signatureIds);

    // Build digest stats
    const totalImpressions = (banners ?? []).reduce(
      (sum: number, b: { impressions: number }) => sum + b.impressions,
      0,
    );
    const totalClicks = (banners ?? []).reduce(
      (sum: number, b: { clicks: number }) => sum + b.clicks,
      0,
    );
    const overallCtr =
      totalImpressions > 0
        ? Math.round((totalClicks / totalImpressions) * 10000) / 100
        : 0;

    const activeBanners = (banners ?? []).filter(
      (b: { is_active: boolean }) => b.is_active,
    ).length;

    const topBanners = (banners ?? [])
      .filter((b: { impressions: number }) => b.impressions > 0)
      .sort(
        (
          a: { clicks: number; impressions: number },
          b: { clicks: number; impressions: number },
        ) => b.clicks / b.impressions - a.clicks / a.impressions,
      )
      .slice(0, 3);

    const topLinks = (links ?? [])
      .sort(
        (a: { clicks: number }, b: { clicks: number }) =>
          b.clicks - a.clicks,
      )
      .slice(0, 5);

    const digest = {
      period: `${since.toISOString().slice(0, 10)} to ${new Date().toISOString().slice(0, 10)}`,
      signatureCount: signatureIds.length,
      activeBanners,
      totalImpressions,
      totalClicks,
      overallCtr,
      topBanners: topBanners.map(
        (b: { prompt: string; impressions: number; clicks: number }) => ({
          prompt: b.prompt.slice(0, 50),
          impressions: b.impressions,
          clicks: b.clicks,
          ctr:
            b.impressions > 0
              ? Math.round((b.clicks / b.impressions) * 10000) / 100
              : 0,
        }),
      ),
      topLinks: topLinks.map(
        (l: { destination_url: string; label: string | null; clicks: number }) => ({
          url: l.destination_url,
          label: l.label,
          clicks: l.clicks,
        }),
      ),
    };

    // Send via Resend if configured
    if (resendKey && user.email) {
      const html = buildDigestHtml(digest);

      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: 'Email Siggy <noreply@emailsiggy.com>',
          to: [user.email],
          subject: `Weekly Digest: ${digest.period}`,
          html,
        }),
      });

      if (!resendRes.ok) {
        console.error('Resend error:', await resendRes.text());
        return new Response(
          JSON.stringify({ error: 'Failed to send digest email' }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
          },
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: `Weekly digest sent to ${user.email}`,
          digest,
        }),
        { headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      );
    }

    // No Resend key — return digest data only
    return new Response(JSON.stringify({ success: true, digest }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});

// ─── HTML Builder ───────────────────────────────────────────────────────────

function buildDigestHtml(digest: {
  period: string;
  signatureCount: number;
  activeBanners: number;
  totalImpressions: number;
  totalClicks: number;
  overallCtr: number;
  topBanners: { prompt: string; impressions: number; clicks: number; ctr: number }[];
  topLinks: { url: string; label: string | null; clicks: number }[];
}): string {
  const bannerRows = digest.topBanners
    .map(
      (b) =>
        `<tr><td style="padding:6px 12px">${b.prompt}</td><td style="padding:6px 12px;text-align:right">${b.impressions}</td><td style="padding:6px 12px;text-align:right">${b.clicks}</td><td style="padding:6px 12px;text-align:right">${b.ctr}%</td></tr>`,
    )
    .join('');

  const linkRows = digest.topLinks
    .map(
      (l) =>
        `<tr><td style="padding:6px 12px">${l.label ?? l.url}</td><td style="padding:6px 12px;text-align:right">${l.clicks}</td></tr>`,
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1a1a2e;max-width:600px;margin:0 auto;padding:24px">
  <h1 style="color:#6C63FF;font-size:24px;margin-bottom:4px">Weekly Performance Digest</h1>
  <p style="color:#64748b;margin-top:0">${digest.period}</p>

  <table style="width:100%;border-collapse:collapse;margin:16px 0">
    <tr>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.totalImpressions.toLocaleString()}</div>
        <div style="font-size:13px;color:#64748b">Impressions</div>
      </td>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.totalClicks.toLocaleString()}</div>
        <div style="font-size:13px;color:#64748b">Clicks</div>
      </td>
      <td style="padding:12px;background:#f8fafc;border-radius:8px;text-align:center">
        <div style="font-size:28px;font-weight:700;color:#6C63FF">${digest.overallCtr}%</div>
        <div style="font-size:13px;color:#64748b">CTR</div>
      </td>
    </tr>
  </table>

  <p style="color:#64748b;font-size:14px">${digest.signatureCount} signature${digest.signatureCount !== 1 ? 's' : ''} &middot; ${digest.activeBanners} active banner${digest.activeBanners !== 1 ? 's' : ''}</p>

  ${
    bannerRows
      ? `
  <h2 style="font-size:18px;margin-top:24px">Top Banners</h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px">
    <tr style="background:#f1f5f9"><th style="padding:6px 12px;text-align:left">Banner</th><th style="padding:6px 12px;text-align:right">Views</th><th style="padding:6px 12px;text-align:right">Clicks</th><th style="padding:6px 12px;text-align:right">CTR</th></tr>
    ${bannerRows}
  </table>`
      : ''
  }

  ${
    linkRows
      ? `
  <h2 style="font-size:18px;margin-top:24px">Top Links</h2>
  <table style="width:100%;border-collapse:collapse;font-size:14px">
    <tr style="background:#f1f5f9"><th style="padding:6px 12px;text-align:left">Link</th><th style="padding:6px 12px;text-align:right">Clicks</th></tr>
    ${linkRows}
  </table>`
      : ''
  }

  <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0">
  <p style="color:#94a3b8;font-size:12px;text-align:center">Email Siggy &middot; Sent automatically based on your automation settings</p>
</body>
</html>`.trim();
}
