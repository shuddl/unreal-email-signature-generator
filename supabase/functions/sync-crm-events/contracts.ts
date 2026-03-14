export type CrmEventType = 'open' | 'click';

export interface IncomingCrmEvent {
  type: CrmEventType;
  signatureId: string;
  recipientEmail?: string;
  timestamp: string;
  linkUrl?: string;
}

export interface RejectedCrmEvent {
  index: number;
  reason: string;
}

export interface ParsedCrmEvents {
  valid: IncomingCrmEvent[];
  rejected: RejectedCrmEvent[];
}

function sanitizeLinkUrl(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || value.trim().length === 0) return null;

  const candidate = value.trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeEmail(email: unknown): string | null {
  if (typeof email !== 'string' || email.trim().length === 0) {
    return null;
  }
  const candidate = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(candidate)) {
    return null;
  }
  return candidate.replace(/'/g, '');
}

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function parseEvents(value: unknown): ParsedCrmEvents {
  const valid: IncomingCrmEvent[] = [];
  const rejected: RejectedCrmEvent[] = [];

  if (!Array.isArray(value)) {
    return {
      valid,
      rejected: [{ index: -1, reason: 'events must be an array' }],
    };
  }

  value.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      rejected.push({ index, reason: 'event must be an object' });
      return;
    }

    const event = raw as Partial<IncomingCrmEvent>;
    if (event.type !== 'open' && event.type !== 'click') {
      rejected.push({ index, reason: 'type must be open or click' });
      return;
    }

    if (typeof event.signatureId !== 'string' || event.signatureId.trim().length === 0) {
      rejected.push({ index, reason: 'signatureId is required' });
      return;
    }

    if (!isValidIsoTimestamp(event.timestamp)) {
      rejected.push({ index, reason: 'timestamp must be a valid ISO date string' });
      return;
    }

    const sanitizedEmail = sanitizeEmail(event.recipientEmail);
    if (event.recipientEmail && !sanitizedEmail) {
      rejected.push({ index, reason: 'recipientEmail is invalid' });
      return;
    }

    const sanitizedLinkUrl = sanitizeLinkUrl(event.linkUrl);
    if (event.linkUrl && !sanitizedLinkUrl) {
      rejected.push({ index, reason: 'linkUrl must be a valid http(s) URL' });
      return;
    }

    valid.push({
      type: event.type,
      signatureId: event.signatureId.trim(),
      recipientEmail: sanitizedEmail ?? undefined,
      timestamp: new Date(event.timestamp).toISOString(),
      linkUrl: sanitizedLinkUrl ?? undefined,
    });
  });

  return { valid, rejected };
}

export function buildQueueRows(
  userId: string,
  integrationId: string,
  events: IncomingCrmEvent[]
): Array<{
  user_id: string;
  integration_id: string;
  event_type: CrmEventType;
  payload: IncomingCrmEvent;
  status: 'pending';
}> {
  return events.map((event) => ({
    user_id: userId,
    integration_id: integrationId,
    event_type: event.type,
    payload: event,
    status: 'pending' as const,
  }));
}
