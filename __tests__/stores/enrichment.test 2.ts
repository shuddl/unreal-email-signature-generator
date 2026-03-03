import { useEnrichmentStore } from '../../lib/stores/enrichment';
import type { EnrichmentResult } from '../../lib/types/enrichment';

const mockResult: EnrichmentResult = {
  individual: {
    fullName: null,
    headshotUrl: 'https://gravatar.com/avatar/abc?s=200&d=404',
    email: 'test@acme.com',
    confidence: { headshotUrl: 75 },
  },
  company: {
    name: 'Acme Corp',
    description: 'A test company',
    logoUrl: 'https://acme.com/favicon.ico',
    website: 'https://acme.com',
    socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/acme' }],
    brandColors: { primary: '#FF0000', secondary: null },
    phone: null,
    address: null,
    confidence: { name: 85, logoUrl: 60 },
  },
  cachedAt: new Date().toISOString(),
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
  },
}));

beforeEach(() => {
  const { supabase } = require('../../lib/supabase');
  supabase.functions.invoke.mockResolvedValue({ data: mockResult, error: null });

  useEnrichmentStore.setState({
    result: null,
    isLoading: false,
    error: null,
  });
});

describe('enrichment store', () => {
  it('starts with no result', () => {
    const state = useEnrichmentStore.getState();
    expect(state.result).toBeNull();
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('enrich sets loading then result', async () => {
    await useEnrichmentStore.getState().enrich('test@acme.com');
    const state = useEnrichmentStore.getState();
    expect(state.result).toEqual(mockResult);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('clear resets state', async () => {
    await useEnrichmentStore.getState().enrich('test@acme.com');
    useEnrichmentStore.getState().clear();
    expect(useEnrichmentStore.getState().result).toBeNull();
  });

  it('handles errors', async () => {
    const { supabase } = require('../../lib/supabase');
    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'Edge Function failed' },
    });

    await useEnrichmentStore.getState().enrich('bad@email.com');
    const state = useEnrichmentStore.getState();
    expect(state.error).toBe('Edge Function failed');
    expect(state.result).toBeNull();
  });
});
