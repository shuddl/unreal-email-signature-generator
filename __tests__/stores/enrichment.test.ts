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
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    await useEnrichmentStore.getState().enrich('bad@email.com');
    const state = useEnrichmentStore.getState();
    expect(state.error).toBe('Edge Function failed');
    expect(state.result).toEqual({
      individual: {
        fullName: null,
        headshotUrl: null,
        email: 'bad@email.com',
        confidence: {},
      },
      company: {
        name: null,
        description: null,
        logoUrl: null,
        website: 'https://email.com',
        socialLinks: [],
        brandColors: { primary: null, secondary: null },
        phone: null,
        address: null,
        confidence: {},
      },
      cachedAt: expect.any(String),
    });
    expect(consoleError).toHaveBeenCalledWith('[enrichment] lookup failed', {
      email: 'bad@email.com',
      message: 'Edge Function failed',
      responseError: null,
    });
    consoleError.mockRestore();
  });

  it('falls back to a minimal result when the function returns an unexpected payload', async () => {
    const { supabase } = require('../../lib/supabase');
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    supabase.functions.invoke.mockResolvedValueOnce({
      data: { company: { website: 'https://acme.com' } },
      error: null,
    });

    await useEnrichmentStore.getState().enrich('test@acme.com');

    const state = useEnrichmentStore.getState();
    expect(state.error).toBe('Unexpected response format');
    expect(state.result).toEqual({
      individual: {
        fullName: null,
        headshotUrl: null,
        email: 'test@acme.com',
        confidence: {},
      },
      company: {
        name: null,
        description: null,
        logoUrl: null,
        website: 'https://acme.com',
        socialLinks: [],
        brandColors: { primary: null, secondary: null },
        phone: null,
        address: null,
        confidence: {},
      },
      cachedAt: expect.any(String),
    });
    expect(consoleError).toHaveBeenCalledWith('[enrichment] lookup returned unexpected payload', {
      email: 'test@acme.com',
      data: { company: { website: 'https://acme.com' } },
    });
    consoleError.mockRestore();
  });

  it('recovers with fallback data when invoke throws unexpectedly', async () => {
    const { supabase } = require('../../lib/supabase');
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    supabase.functions.invoke.mockRejectedValueOnce(new Error('Network request failed'));

    await useEnrichmentStore.getState().enrich('crash@test.com');

    const state = useEnrichmentStore.getState();
    expect(state.error).toBe('Network request failed');
    expect(state.result).toEqual({
      individual: {
        fullName: null,
        headshotUrl: null,
        email: 'crash@test.com',
        confidence: {},
      },
      company: {
        name: null,
        description: null,
        logoUrl: null,
        website: 'https://test.com',
        socialLinks: [],
        brandColors: { primary: null, secondary: null },
        phone: null,
        address: null,
        confidence: {},
      },
      cachedAt: expect.any(String),
    });
    expect(consoleError).toHaveBeenCalledWith('[enrichment] lookup crashed', {
      email: 'crash@test.com',
      message: 'Network request failed',
    });
    consoleError.mockRestore();
  });
});
