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

jest.mock('../../lib/constants/config', () => ({
  Config: {
    supabase: { url: 'https://test.supabase.co', anonKey: 'test-anon' },
    cloudflare: { workerUrl: 'https://t.test.workers.dev' },
    revenueCat: { apiKey: 'test' },
    cdn: { iconsBase: 'https://cdn.test/icons' },
  },
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    from: jest.fn((_table: string) => ({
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
        in: jest.fn().mockImplementation((col: string, vals: string[]) => {
          mockBanners = mockBanners.filter((b: any) => !vals.includes(b[col]));
          return Promise.resolve({ error: null });
        }),
      }),
    })),
    functions: {
      invoke: jest.fn().mockImplementation((fnName: string) => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Generation failed' } });
        }
        if (fnName === 'resolve-ab-winner') {
          return Promise.resolve({
            data: { status: 'resolved', winnerId: 'banner_1' },
            error: null,
          });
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
    previewOptions: [],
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
      // The installed image must hit the worker /b/:id route, not the static asset.
      expect(bannerBlock.config.imageUrl).toBe('https://t.test.workers.dev/b/banner_1');
      expect(bannerBlock.config.imageUrl).not.toContain('example.com/banner.png');
      expect(bannerBlock.config.bannerId).toBe('banner_1');
      // The static asset URL is retained for preview only.
      expect(bannerBlock.config.sourceImageUrl).toBe('https://example.com/banner.png');
      expect(bannerBlock.enabled).toBe(true);
    });
  });

  describe('generateBannerOptions', () => {
    it('generates 4 banner options in parallel', async () => {
      const result = await useBannerStore.getState().generateBannerOptions('Summer sale', {
        stylePreset: 'professional',
        dimensions: '600x200',
      });

      expect(result).toHaveLength(4);
      expect(useBannerStore.getState().previewOptions).toHaveLength(4);
      expect(useBannerStore.getState().isGenerating).toBe(false);
    });

    it('throws when all generations fail', async () => {
      mockShouldError = true;
      await expect(
        useBannerStore.getState().generateBannerOptions('Test', {
          stylePreset: 'professional',
          dimensions: '600x200',
        })
      ).rejects.toThrow('All banner generations failed');
    });
  });

  describe('selectBannerOption', () => {
    it('selects one option and adds it to banners', async () => {
      // Pre-populate preview options
      await useBannerStore.getState().generateBannerOptions('Test', {
        stylePreset: 'bold',
        dimensions: '600x200',
      });
      const opts = useBannerStore.getState().previewOptions;
      expect(opts.length).toBeGreaterThan(0);

      await useBannerStore.getState().selectBannerOption(opts[0].id);
      expect(useBannerStore.getState().previewOptions).toHaveLength(0);
      expect(useBannerStore.getState().banners).toHaveLength(1);
    });
  });

  describe('clearPreviewOptions', () => {
    it('clears preview options', async () => {
      await useBannerStore.getState().generateBannerOptions('Test', {
        stylePreset: 'minimal',
        dimensions: '600x100',
      });
      expect(useBannerStore.getState().previewOptions.length).toBeGreaterThan(0);

      useBannerStore.getState().clearPreviewOptions();
      expect(useBannerStore.getState().previewOptions).toHaveLength(0);
    });
  });

  describe('createABTest', () => {
    it('creates an A/B test linking two banners', async () => {
      mockBanners = [
        { ...mockGeneratedBanner, id: 'banner_a' },
        { ...mockGeneratedBanner, id: 'banner_b', prompt: 'Winter promo' },
      ];
      await useBannerStore.getState().loadBanners();

      const testId = await useBannerStore.getState().createABTest('banner_a', 'banner_b');
      expect(typeof testId).toBe('string');

      const state = useBannerStore.getState();
      const a = state.banners.find((b) => b.id === 'banner_a');
      const b = state.banners.find((b) => b.id === 'banner_b');
      expect(a!.abVariant).toBe('A');
      expect(b!.abVariant).toBe('B');
    });
  });

  describe('resolveABWinner', () => {
    it('calls resolve-ab-winner edge function and returns winner', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      const winnerId = await useBannerStore.getState().resolveABWinner('test-uuid-123');
      expect(winnerId).toBe('banner_1');
    });
  });
});
