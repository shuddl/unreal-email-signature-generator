import { useTemplateStore } from '../../lib/stores/templates';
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

const mockTemplate = {
  id: 'test-template',
  name: 'Test Template',
  category: 'professional',
  industry: null,
  config: {
    layout: 'vertical',
    blocks: [
      {
        id: 'b1',
        type: 'identity',
        enabled: true,
        order: 0,
        config: { fullName: 'Test' },
      },
    ],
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
  preview_url: null,
  is_premium: false,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
};

describe('Template store', () => {
  beforeEach(() => {
    useTemplateStore.setState({
      templates: [],
      isLoading: false,
      error: null,
      selectedCategory: null,
    });
    jest.clearAllMocks();
  });

  it('should initialize with empty templates', () => {
    const state = useTemplateStore.getState();
    expect(state.templates).toEqual([]);
    expect(state.selectedCategory).toBeNull();
  });

  it('should load templates from supabase', async () => {
    const mockSelect = jest.fn().mockReturnValue({
      order: jest.fn().mockResolvedValue({ data: [mockTemplate], error: null }),
    });
    (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

    await useTemplateStore.getState().loadTemplates();

    expect(supabase.from).toHaveBeenCalledWith('templates');
    const state = useTemplateStore.getState();
    expect(state.templates).toHaveLength(1);
    expect(state.templates[0].id).toBe('test-template');
    expect(state.templates[0].isPremium).toBe(false);
  });

  it('should handle load error', async () => {
    const mockSelect = jest.fn().mockReturnValue({
      order: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
    });
    (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

    await useTemplateStore.getState().loadTemplates();

    const state = useTemplateStore.getState();
    expect(state.error).toBe('DB error');
    expect(state.templates).toEqual([]);
    expect(state.isLoading).toBe(false);
  });

  it('should filter templates by category', () => {
    useTemplateStore.setState({
      templates: [
        {
          id: 'a',
          name: 'A',
          category: 'professional',
          industry: null,
          config: {} as any,
          previewUrl: null,
          isPremium: false,
          sortOrder: 1,
        },
        {
          id: 'b',
          name: 'B',
          category: 'creative',
          industry: null,
          config: {} as any,
          previewUrl: null,
          isPremium: false,
          sortOrder: 2,
        },
      ],
      selectedCategory: 'professional',
    });

    const filtered = useTemplateStore.getState().filteredTemplates();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('a');
  });

  it('should return all templates when no category selected', () => {
    useTemplateStore.setState({
      templates: [
        {
          id: 'a',
          name: 'A',
          category: 'professional',
          industry: null,
          config: {} as any,
          previewUrl: null,
          isPremium: false,
          sortOrder: 1,
        },
        {
          id: 'b',
          name: 'B',
          category: 'creative',
          industry: null,
          config: {} as any,
          previewUrl: null,
          isPremium: false,
          sortOrder: 2,
        },
      ],
      selectedCategory: null,
    });

    const filtered = useTemplateStore.getState().filteredTemplates();
    expect(filtered).toHaveLength(2);
  });

  it('should set category', () => {
    useTemplateStore.getState().setCategory('bold');
    expect(useTemplateStore.getState().selectedCategory).toBe('bold');
  });

  it('should clear category with null', () => {
    useTemplateStore.getState().setCategory('bold');
    useTemplateStore.getState().setCategory(null);
    expect(useTemplateStore.getState().selectedCategory).toBeNull();
  });
});
