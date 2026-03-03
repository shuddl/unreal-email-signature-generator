import { useVersionStore } from '../../lib/stores/versions';
import { useSignatureStore } from '../../lib/stores/signatures';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: {
    getState: jest.fn(),
  },
}));

jest.mock('../../lib/html-generator', () => ({
  generateSignatureHTML: jest.fn().mockReturnValue({
    html: '<div>mock</div>',
    trackedLinks: [],
  }),
}));

const mockVersion = {
  id: 'ver-1',
  signature_id: 'sig-1',
  version: 1,
  config: {
    layout: 'vertical',
    blocks: [],
    styles: {
      primaryColor: '#000',
      secondaryColor: '#666',
      fontFamily: 'Arial',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#00F',
      maxWidth: 600,
    },
  },
  html: '<div>v1</div>',
  change_summary: 'Initial',
  changed_by: 'user-1',
  created_at: '2026-01-01T00:00:00Z',
};

describe('Version store', () => {
  beforeEach(() => {
    useVersionStore.setState({
      versions: [],
      isLoading: false,
      error: null,
    });
    jest.clearAllMocks();
  });

  it('should initialize with empty versions', () => {
    const state = useVersionStore.getState();
    expect(state.versions).toEqual([]);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('should load versions from supabase', async () => {
    const mockSelect = jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [mockVersion], error: null }),
      }),
    });
    (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

    await useVersionStore.getState().loadVersions('sig-1');

    expect(supabase.from).toHaveBeenCalledWith('signature_versions');
    const state = useVersionStore.getState();
    expect(state.versions).toHaveLength(1);
    expect(state.versions[0].signatureId).toBe('sig-1');
    expect(state.versions[0].version).toBe(1);
  });

  it('should handle load error', async () => {
    const mockSelect = jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
      }),
    });
    (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

    await useVersionStore.getState().loadVersions('sig-1');

    const state = useVersionStore.getState();
    expect(state.error).toBe('DB error');
    expect(state.versions).toEqual([]);
  });

  it('should rollback to a version', async () => {
    const oldConfig = mockVersion.config;
    const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);
    (useSignatureStore.getState as jest.Mock).mockReturnValue({
      updateSignature: mockUpdateSignature,
    });

    useVersionStore.setState({
      versions: [
        {
          id: 'ver-1',
          signatureId: 'sig-1',
          version: 1,
          config: oldConfig as any,
          html: '<div>v1</div>',
          changeSummary: 'Initial',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
    });

    await useVersionStore.getState().rollbackToVersion('sig-1', 'ver-1');

    expect(mockUpdateSignature).toHaveBeenCalledWith('sig-1', oldConfig);
  });

  it('should throw when version not found for rollback', async () => {
    useVersionStore.setState({ versions: [] });

    await expect(
      useVersionStore.getState().rollbackToVersion('sig-1', 'nonexistent')
    ).rejects.toThrow('Version not found');
  });
});
