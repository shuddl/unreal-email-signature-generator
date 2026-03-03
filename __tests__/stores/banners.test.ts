let mockBanners: any[] = [];
let mockShouldError = false;
let mockGeneratedBanner: any = null;
const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: {
    getState: jest.fn(() => ({
      signatures: [
        {
          id: 'sig_abc',
          config: {
            layout: 'vertical',
            blocks: [
              {
                id: 'block-1',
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
              linkColor: '#00f',
              maxWidth: 600,
            },
          },
        },
      ],
      updateSignature: mockUpdateSignature,
    })),
  },
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    from: jest.fn((table: string) => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockImplementation(() => {
          if (mockShouldError) {
            return Promise.resolve({ data: null, error: { message: 'DB error' } });
          }
          return Promise.resolve({ data: [...mockBanners], error: null });
        }),
      }),
      update: jest.fn().mockImplementation((updates: any) => ({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          const idx = mockBanners.findIndex((b: any) => b[col] === val);
          if (idx !== -1) mockBanners[idx] = { ...mockBanners[idx], ...updates };
          if (mockShouldError) return Promise.resolve({ error: { message: 'Update error' } });
          return Promise.resolve({ error: null });
        }),
      })),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          mockBanners = mockBanners.filter((b: any) => b[col] !== val);
          if (mockShouldError) return Promise.resolve({ error: { message: 'Delete error' } });
          return Promise.resolve({ error: null });
        }),
      }),
    })),
    functions: {
      invoke: jest.fn().mockImplementation(() => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Generation failed' } });
        }
        return Promise.resolve({ data: mockGeneratedBanner, error: null });
      }),
    },
  },
}));

import { useBannerStore } from '../../lib/stores/banners';

beforeEach(() => {
  mockBanners = [];
  mockShouldError = false;
  mockGeneratedBanner = {
    id: 'banner_1',
    user_id: 'user_123',
    prompt: 'Summer sale',
    style_preset: 'professional',
    image_url: 'https://example.com/banner.png',
    thumbnail_url: null,
    dimensions: '600x200',
    link_url: null,
    alt_text: 'Summer sale',
    is_active: true,
    ab_variant: null,
    ab_test_id: null,
    impressions: 0,
    clicks: 0,
    status: 'active',
    signature_id: null,
    approved_by: null,
    created_at: '2026-02-23T00:00:00Z',
  };

  mockUpdateSignature.mockClear();

  useBannerStore.setState({
    banners: [],
    isLoading: false,
    isGenerating: false,
    error: null,
  });
});

describe('banner store', () => {
  describe('initial state', () => {
    it('starts with empty banners array', () => {
      expect(useBannerStore.getState().banners).toEqual([]);
    });

    it('starts with isGenerating false', () => {
      expect(useBannerStore.getState().isGenerating).toBe(false);
    });
  });

  describe('loadBanners', () => {
    it('loads banners from database', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      const state = useBannerStore.getState();
      expect(state.banners).toHaveLength(1);
      expect(state.banners[0].id).toBe('banner_1');
      expect(state.banners[0].prompt).toBe('Summer sale');
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useBannerStore.getState().loadBanners();
      expect(useBannerStore.getState().error).toBe('DB error');
    });
  });

  describe('generateBanner', () => {
    it('generates a banner and adds to local array', async () => {
      const id = await useBannerStore.getState().generateBanner('Summer sale', {
        stylePreset: 'professional',
        dimensions: '600x200',
      });

      expect(id).toBe('banner_1');
      expect(useBannerStore.getState().banners).toHaveLength(1);
      expect(useBannerStore.getState().isGenerating).toBe(false);
    });

    it('sets error on generation failure', async () => {
      mockShouldError = true;
      await expect(
        useBannerStore.getState().generateBanner('Test', {
          stylePreset: 'professional',
          dimensions: '600x200',
        })
      ).rejects.toThrow('Generation failed');
    });
  });

  describe('deleteBanner', () => {
    it('removes banner from local array', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();
      expect(useBannerStore.getState().banners).toHaveLength(1);

      await useBannerStore.getState().deleteBanner('banner_1');
      expect(useBannerStore.getState().banners).toHaveLength(0);
    });
  });

  describe('toggleActive', () => {
    it('toggles banner active state', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      await useBannerStore.getState().toggleActive('banner_1', false);
      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner!.isActive).toBe(false);
    });
  });

  describe('assignToSignature', () => {
    it('assigns banner to a signature', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      await useBannerStore.getState().assignToSignature('banner_1', 'sig_abc');
      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner!.signatureId).toBe('sig_abc');
    });

    it('updates signature config with banner block and regenerates HTML', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      await useBannerStore.getState().assignToSignature('banner_1', 'sig_abc');

      expect(mockUpdateSignature).toHaveBeenCalledTimes(1);
      const [sigId, updatedConfig] = mockUpdateSignature.mock.calls[0];
      expect(sigId).toBe('sig_abc');

      // Should have the original identity block plus the new banner block
      const bannerBlock = updatedConfig.blocks.find((b: any) => b.type === 'banner');
      expect(bannerBlock).toBeDefined();
      expect(bannerBlock.config.imageUrl).toBe('https://example.com/banner.png');
      expect(bannerBlock.enabled).toBe(true);
    });
  });
});
