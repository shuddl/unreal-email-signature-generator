import type { Env } from '../types';

export interface EventInput {
  eventType: 'open' | 'click' | 'banner_impression' | 'banner_click' | 'qr_scan' | 'dynamic_impression';
  signatureId: string;
  linkId?: string;
  bannerId?: string;
  campaignId?: string;
  abVariant?: string;
  userAgent: string;
  deviceType: string;
  emailClient: string;
  country: string | null;
  city: string | null;
}

export interface AnalyticsEventPayload {
  event_type: string;
  signature_id: string;
  link_id?: string;
  banner_id?: string;
  campaign_id?: string;
  ab_variant?: string;
  user_agent: string;
  device_type: string;
  email_client: string;
  country: string | null;
  city: string | null;
}

export function buildEventPayload(input: EventInput): AnalyticsEventPayload {
  const payload: AnalyticsEventPayload = {
    event_type: input.eventType,
    signature_id: input.signatureId,
    user_agent: input.userAgent,
    device_type: input.deviceType,
    email_client: input.emailClient,
    country: input.country,
    city: input.city,
  };
  if (input.linkId) payload.link_id = input.linkId;
  if (input.bannerId) payload.banner_id = input.bannerId;
  if (input.campaignId) payload.campaign_id = input.campaignId;
  if (input.abVariant) payload.ab_variant = input.abVariant;
  return payload;
}

export async function logEvent(env: Env, input: EventInput): Promise<void> {
  const payload = buildEventPayload(input);
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/analytics_events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`Analytics event log failed: ${res.status} for ${input.eventType}`);
    }
  } catch {
    console.error('Failed to log analytics event:', input.eventType);
  }
}
