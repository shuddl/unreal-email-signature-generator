// ─── Integration Provider Types ─────────────────────────────────────────────

export type IntegrationProvider =
  | 'hubspot'
  | 'salesforce'
  | 'pipedrive'
  | 'slack'
  | 'teams'
  | 'zapier'
  | 'webhook'
  | 'google_calendar'
  | 'calendly'
  | 'linkedin'
  | 'clearbit';

export type IntegrationDirection = 'push' | 'pull';

export type IntegrationStatus = 'active' | 'inactive' | 'error';

// ─── Integration Metadata ───────────────────────────────────────────────────

export interface IntegrationMeta {
  provider: IntegrationProvider;
  label: string;
  description: string;
  direction: IntegrationDirection;
  icon: string;
  category: 'crm' | 'messaging' | 'automation' | 'enrichment' | 'calendar';
}

export const INTEGRATIONS: IntegrationMeta[] = [
  {
    provider: 'hubspot',
    label: 'HubSpot',
    description: 'Log signature opens/clicks as contact activities',
    direction: 'push',
    icon: 'chart-box-outline',
    category: 'crm',
  },
  {
    provider: 'salesforce',
    label: 'Salesforce',
    description: 'Log activities on lead/contact records',
    direction: 'push',
    icon: 'cloud-outline',
    category: 'crm',
  },
  {
    provider: 'pipedrive',
    label: 'Pipedrive',
    description: 'Log engagement as activities on deals/contacts',
    direction: 'push',
    icon: 'pipe',
    category: 'crm',
  },
  {
    provider: 'slack',
    label: 'Slack',
    description: 'Analytics summaries, milestone alerts, team leaderboards',
    direction: 'push',
    icon: 'slack',
    category: 'messaging',
  },
  {
    provider: 'teams',
    label: 'Microsoft Teams',
    description: 'Analytics summaries, alerts, and leaderboards',
    direction: 'push',
    icon: 'microsoft-teams',
    category: 'messaging',
  },
  {
    provider: 'zapier',
    label: 'Zapier',
    description: 'Generic webhook to any Zapier-supported destination',
    direction: 'push',
    icon: 'flash-outline',
    category: 'automation',
  },
  {
    provider: 'webhook',
    label: 'Webhooks',
    description: 'Raw event data to any URL endpoint',
    direction: 'push',
    icon: 'webhook',
    category: 'automation',
  },
  {
    provider: 'google_calendar',
    label: 'Google Calendar',
    description: 'Detect upcoming events for banner suggestions',
    direction: 'pull',
    icon: 'calendar',
    category: 'calendar',
  },
  {
    provider: 'calendly',
    label: 'Calendly / Cal.com',
    description: 'Show next available slot in meeting scheduler block',
    direction: 'pull',
    icon: 'calendar-clock',
    category: 'calendar',
  },
  {
    provider: 'linkedin',
    label: 'LinkedIn',
    description: 'Enrich profile data via Social Intelligence Engine',
    direction: 'pull',
    icon: 'linkedin',
    category: 'enrichment',
  },
  {
    provider: 'clearbit',
    label: 'Clearbit',
    description: 'Enrich company data (logo, industry, size)',
    direction: 'pull',
    icon: 'domain',
    category: 'enrichment',
  },
];

// ─── Integration Record ─────────────────────────────────────────────────────

export interface IntegrationRecord {
  id: string;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  config: IntegrationConfig;
  lastSyncAt: string | null;
  errorMessage: string | null;
  createdAt: string;
}

// ─── Provider Configs ───────────────────────────────────────────────────────

export type IntegrationConfig =
  | CrmConfig
  | SlackConfig
  | WebhookConfig
  | CalendarConfig
  | EnrichmentConfig;

// ─── OAuth Types ────────────────────────────────────────────────────────────

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string;
  /** ISO 8601 timestamp when the access token expires */
  expiresAt: string;
  /** Salesforce only — instance base URL (e.g. https://myorg.salesforce.com) */
  instanceUrl?: string;
}

export interface CrmConfig {
  /** Legacy API key auth — kept as fallback */
  apiKey?: string;
  /** OAuth token set — preferred over apiKey when present */
  oauthTokens?: OAuthTokens;
  instanceUrl?: string;
  syncEvents: ('open' | 'click' | 'cta_click')[];
  /** Which contact field to use for lookup (default: email) */
  contactEmailField?: string;
}

// ─── CRM Event ──────────────────────────────────────────────────────────────

export interface CRMEvent {
  type: 'open' | 'click';
  signatureId: string;
  /** Recipient email for contact lookup in the CRM */
  recipientEmail?: string;
  timestamp: string;
  linkUrl?: string;
}

export interface SlackConfig {
  webhookUrl: string;
  channel: string;
  notifications: ('weekly_digest' | 'milestone' | 'alert')[];
}

export interface WebhookConfig {
  url: string;
  secret?: string;
  events: string[];
}

export interface CalendarConfig {
  accessToken: string;
  refreshToken?: string;
  calendarId?: string;
}

export interface EnrichmentConfig {
  apiKey: string;
  autoEnrich: boolean;
}

// ─── Create Input ───────────────────────────────────────────────────────────

export interface CreateIntegrationInput {
  provider: IntegrationProvider;
  config: IntegrationConfig;
}
