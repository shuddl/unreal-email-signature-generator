import { useIntegrationStore } from '../../lib/stores/integrations';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    functions: { invoke: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockInvoke = supabase.functions.invoke as jest.Mock;

const sampleRow = {
  id: 'int-1',
  provider: 'hubspot',
  status: 'active',
  config: { apiKey: 'test-key', syncEvents: ['open', 'click'] },
  last_sync_at: '2026-03-01T00:00:00Z',
  error_message: null,
  created_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  useIntegrationStore.setState({
    integrations: [],
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
});

describe('IntegrationStore', () => {
  describe('loadIntegrations', () => {
    it('fetches integrations and maps to records', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [sampleRow], error: null }),
        }),
      });

      await useIntegrationStore.getState().loadIntegrations();

      const { integrations, isLoading, error } = useIntegrationStore.getState();
      expect(integrations).toHaveLength(1);
      expect(integrations[0].id).toBe('int-1');
      expect(integrations[0].provider).toBe('hubspot');
      expect(integrations[0].status).toBe('active');
      expect(isLoading).toBe(false);
      expect(error).toBeNull();
    });

    it('sets error on failure', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
        }),
      });

      await useIntegrationStore.getState().loadIntegrations();

      expect(useIntegrationStore.getState().error).toBe('DB error');
    });
  });

  describe('addIntegration', () => {
    it('creates integration and adds to state', async () => {
      mockFrom.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: sampleRow, error: null }),
          }),
        }),
      });

      const id = await useIntegrationStore
        .getState()
        .addIntegration({ provider: 'hubspot', config: { apiKey: 'key', syncEvents: [] } as any });

      expect(id).toBe('int-1');
      expect(useIntegrationStore.getState().integrations).toHaveLength(1);
    });

    it('throws on add failure', async () => {
      mockFrom.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({
              data: null,
              error: { message: 'Duplicate provider' },
            }),
          }),
        }),
      });

      await expect(
        useIntegrationStore.getState().addIntegration({ provider: 'hubspot', config: {} as any })
      ).rejects.toThrow('Duplicate provider');
    });
  });

  describe('toggleIntegration', () => {
    it('updates integration status', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'int-1',
            provider: 'hubspot',
            status: 'active',
            config: {} as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useIntegrationStore.getState().toggleIntegration('int-1', 'inactive');

      expect(useIntegrationStore.getState().integrations[0].status).toBe('inactive');
    });
  });

  describe('removeIntegration', () => {
    it('removes integration from state', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'int-1',
            provider: 'hubspot',
            status: 'active',
            config: {} as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useIntegrationStore.getState().removeIntegration('int-1');

      expect(useIntegrationStore.getState().integrations).toHaveLength(0);
    });
  });

  describe('testConnection', () => {
    it('returns true and updates status on success', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'int-1',
            provider: 'hubspot',
            status: 'error',
            config: {} as any,
            lastSyncAt: null,
            errorMessage: 'Old error',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      const result = await useIntegrationStore.getState().testConnection('int-1');

      expect(result).toBe(true);
      expect(mockInvoke).toHaveBeenCalledWith('test-integration', {
        body: { integrationId: 'int-1' },
      });
      const updated = useIntegrationStore.getState().integrations[0];
      expect(updated.status).toBe('active');
      expect(updated.errorMessage).toBeNull();
    });

    it('returns false and sets error status on failure', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'int-1',
            provider: 'hubspot',
            status: 'active',
            config: {} as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockInvoke.mockResolvedValue({
        data: { success: false, error: 'Invalid API key' },
        error: null,
      });

      const result = await useIntegrationStore.getState().testConnection('int-1');

      expect(result).toBe(false);
      const updated = useIntegrationStore.getState().integrations[0];
      expect(updated.status).toBe('error');
      expect(updated.errorMessage).toBe('Invalid API key');
    });
  });

  describe('autoEnrichContact', () => {
    it('calls enrich-contact when an active autoEnrich integration exists', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'linkedin-1',
            provider: 'linkedin',
            status: 'active',
            config: { apiKey: 'test-key', autoEnrich: true } as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

      await useIntegrationStore.getState().autoEnrichContact('contact@example.com');

      expect(mockInvoke).toHaveBeenCalledWith('enrich-contact', {
        body: { recipientEmail: 'contact@example.com' },
      });
    });

    it('does not call edge function when autoEnrich is false', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'linkedin-1',
            provider: 'linkedin',
            status: 'active',
            config: { apiKey: 'test-key', autoEnrich: false } as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      await useIntegrationStore.getState().autoEnrichContact('contact@example.com');

      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('does not call edge function when no enrichment integrations exist', async () => {
      useIntegrationStore.setState({ integrations: [] });

      await useIntegrationStore.getState().autoEnrichContact('contact@example.com');

      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('does not throw when the edge function fails', async () => {
      useIntegrationStore.setState({
        integrations: [
          {
            id: 'clearbit-1',
            provider: 'clearbit',
            status: 'active',
            config: { apiKey: 'test-key', autoEnrich: true } as any,
            lastSyncAt: null,
            errorMessage: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockInvoke.mockRejectedValue(new Error('Network error'));

      await expect(
        useIntegrationStore.getState().autoEnrichContact('contact@example.com'),
      ).resolves.toBeUndefined();
    });
  });
});
