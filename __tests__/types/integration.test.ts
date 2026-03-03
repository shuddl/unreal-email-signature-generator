import type {
  IntegrationProvider,
  IntegrationDirection,
  IntegrationStatus,
  IntegrationRecord,
  IntegrationConfig,
  CrmConfig,
  SlackConfig,
  WebhookConfig,
  CreateIntegrationInput,
} from '../../lib/types/integration';
import { INTEGRATIONS } from '../../lib/types/integration';

describe('Integration types', () => {
  it('INTEGRATIONS contains all 11 providers', () => {
    expect(INTEGRATIONS).toHaveLength(11);
  });

  it('each integration has required metadata fields', () => {
    for (const meta of INTEGRATIONS) {
      expect(meta.provider).toBeDefined();
      expect(meta.label).toBeDefined();
      expect(meta.description).toBeDefined();
      expect(['push', 'pull']).toContain(meta.direction);
      expect(meta.icon).toBeDefined();
      expect(['crm', 'messaging', 'automation', 'enrichment', 'calendar']).toContain(meta.category);
    }
  });

  it('has unique provider values', () => {
    const providers = INTEGRATIONS.map((m) => m.provider);
    expect(new Set(providers).size).toBe(providers.length);
  });

  it('CRM providers are push direction', () => {
    const crms = INTEGRATIONS.filter((m) => m.category === 'crm');
    expect(crms.length).toBeGreaterThan(0);
    for (const crm of crms) {
      expect(crm.direction).toBe('push');
    }
  });

  it('enrichment providers are pull direction', () => {
    const enrichments = INTEGRATIONS.filter((m) => m.category === 'enrichment');
    expect(enrichments.length).toBeGreaterThan(0);
    for (const e of enrichments) {
      expect(e.direction).toBe('pull');
    }
  });

  it('IntegrationRecord shape is valid', () => {
    const record: IntegrationRecord = {
      id: 'int-1',
      provider: 'hubspot',
      status: 'active',
      config: { apiKey: 'test', syncEvents: ['open', 'click'] } as CrmConfig,
      lastSyncAt: '2026-03-01T00:00:00Z',
      errorMessage: null,
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(record.provider).toBe('hubspot');
    expect(record.status).toBe('active');
  });

  it('SlackConfig shape is valid', () => {
    const config: SlackConfig = {
      webhookUrl: 'https://hooks.slack.com/xxx',
      channel: '#analytics',
      notifications: ['weekly_digest', 'milestone'],
    };
    expect(config.notifications).toHaveLength(2);
  });

  it('WebhookConfig shape is valid', () => {
    const config: WebhookConfig = {
      url: 'https://example.com/webhook',
      secret: 'supersecret',
      events: ['open', 'click'],
    };
    expect(config.events).toHaveLength(2);
  });

  it('CreateIntegrationInput shape is valid', () => {
    const input: CreateIntegrationInput = {
      provider: 'slack',
      config: {
        webhookUrl: 'https://hooks.slack.com/xxx',
        channel: '#general',
        notifications: ['alert'],
      } as SlackConfig,
    };
    expect(input.provider).toBe('slack');
  });
});
