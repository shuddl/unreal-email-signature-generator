import { useTemplateStore } from '../../lib/stores/templates';
import { useSignatureStore } from '../../lib/stores/signatures';
import { usePlanStore } from '../../lib/stores/plan';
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

jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: {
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

  describe('applyTemplate', () => {
    const freeTemplate = {
      id: 'free-tpl',
      name: 'Free Template',
      category: 'professional' as const,
      industry: null,
      config: {
        layout: 'vertical' as const,
        blocks: [
          {
            id: 'b1',
            type: 'identity' as const,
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
      previewUrl: null,
      isPremium: false,
      sortOrder: 1,
    };

    const premiumTemplate = {
      ...freeTemplate,
      id: 'premium-tpl',
      name: 'Premium Template',
      isPremium: true,
    };

    it('should apply a free template and return new signature id', async () => {
      const mockCreateSignature = jest.fn().mockResolvedValue('new-sig-id');
      const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        createSignature: mockCreateSignature,
        updateSignature: mockUpdateSignature,
      });
      (usePlanStore.getState as jest.Mock).mockReturnValue({
        canAccessPremium: () => false,
      });

      useTemplateStore.setState({ templates: [freeTemplate] });

      const id = await useTemplateStore.getState().applyTemplate('free-tpl');

      expect(id).toBe('new-sig-id');
      expect(mockCreateSignature).toHaveBeenCalledWith('Free Template Signature');
      expect(mockUpdateSignature).toHaveBeenCalledWith(
        'new-sig-id',
        expect.objectContaining({ layout: 'vertical' })
      );
    });

    it('should throw when template not found', async () => {
      useTemplateStore.setState({ templates: [] });

      await expect(useTemplateStore.getState().applyTemplate('nonexistent')).rejects.toThrow(
        'Template not found'
      );
    });

    it('should throw when free user tries premium template', async () => {
      (usePlanStore.getState as jest.Mock).mockReturnValue({
        canAccessPremium: () => false,
      });

      useTemplateStore.setState({ templates: [premiumTemplate] });

      await expect(useTemplateStore.getState().applyTemplate('premium-tpl')).rejects.toThrow(
        'Premium template requires an upgraded plan'
      );
    });

    it('should allow pro user to apply premium template', async () => {
      const mockCreateSignature = jest.fn().mockResolvedValue('new-sig-id');
      const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        createSignature: mockCreateSignature,
        updateSignature: mockUpdateSignature,
      });
      (usePlanStore.getState as jest.Mock).mockReturnValue({
        canAccessPremium: () => true,
      });

      useTemplateStore.setState({ templates: [premiumTemplate] });

      const id = await useTemplateStore.getState().applyTemplate('premium-tpl');
      expect(id).toBe('new-sig-id');
    });

    it('should deep clone template config so original is not mutated', async () => {
      const mockCreateSignature = jest.fn().mockResolvedValue('new-sig-id');
      const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        createSignature: mockCreateSignature,
        updateSignature: mockUpdateSignature,
      });
      (usePlanStore.getState as jest.Mock).mockReturnValue({
        canAccessPremium: () => false,
      });

      useTemplateStore.setState({ templates: [freeTemplate] });

      await useTemplateStore.getState().applyTemplate('free-tpl');

      const passedConfig = mockUpdateSignature.mock.calls[0][1];
      expect(passedConfig).not.toBe(freeTemplate.config);
      expect(passedConfig).toEqual(freeTemplate.config);
    });
  });
});
