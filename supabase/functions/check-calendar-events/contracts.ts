export interface CalendarEvent {
  id: string;
  name: string;
  startTime: string;
  provider: 'google_calendar' | 'calendly';
}

export interface CalendarIntegration {
  id: string;
  provider: 'google_calendar' | 'calendly';
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string | null;
}

interface GoogleCalendarItem {
  id?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
}

interface CalendlyEventItem {
  uri?: string;
  name?: string;
  start_time?: string;
}

interface IntegrationConfigShape {
  accessToken?: unknown;
  refreshToken?: unknown;
  expiresAt?: unknown;
}

interface IntegrationRowShape {
  id?: unknown;
  provider?: unknown;
  config?: unknown;
}

function normalizeProvider(provider: unknown): CalendarIntegration['provider'] | null {
  if (provider === 'google_calendar' || provider === 'calendly') {
    return provider;
  }
  return null;
}

export function buildWindow(now: Date, hoursAhead = 48): { minIso: string; maxIso: string } {
  const cutoff = new Date(now.getTime() + hoursAhead * 60 * 60 * 1000);
  return {
    minIso: now.toISOString(),
    maxIso: cutoff.toISOString(),
  };
}

export function normalizeGoogleCalendarItems(
  items: GoogleCalendarItem[] | undefined,
  nowIso: string,
  idFactory: () => string = () => crypto.randomUUID()
): CalendarEvent[] {
  return (items ?? [])
    .filter((item) => item.summary)
    .map((item) => ({
      id: item.id ?? idFactory(),
      name: item.summary!,
      startTime: item.start?.dateTime ?? item.start?.date ?? nowIso,
      provider: 'google_calendar' as const,
    }));
}

export function normalizeCalendlyItems(
  items: CalendlyEventItem[] | undefined,
  nowIso: string,
  idFactory: () => string = () => crypto.randomUUID()
): CalendarEvent[] {
  return (items ?? [])
    .filter((item) => item.name)
    .map((item) => ({
      id: item.uri ?? idFactory(),
      name: item.name!,
      startTime: item.start_time ?? nowIso,
      provider: 'calendly' as const,
    }));
}

export function normalizeCalendarIntegrations(rows: unknown): CalendarIntegration[] {
  if (!Array.isArray(rows)) {
    return [];
  }

  const normalized: CalendarIntegration[] = [];

  for (const row of rows) {
    if (typeof row !== 'object' || row === null) {
      continue;
    }

    const shape = row as IntegrationRowShape;
    const provider = normalizeProvider(shape.provider);
    if (!provider || typeof shape.id !== 'string' || shape.id.length === 0) {
      continue;
    }

    const config = (shape.config ?? {}) as IntegrationConfigShape;
    if (typeof config !== 'object' || config === null) {
      continue;
    }

    if (typeof config.accessToken !== 'string' || config.accessToken.trim().length === 0) {
      continue;
    }

    normalized.push({
      id: shape.id,
      provider,
      accessToken: config.accessToken.trim(),
      refreshToken: typeof config.refreshToken === 'string' ? config.refreshToken : null,
      expiresAt: typeof config.expiresAt === 'string' ? config.expiresAt : null,
    });
  }

  return normalized;
}
