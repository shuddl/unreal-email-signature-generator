// Tests for AI banner copy generation actions in the banner store.
// Covers: generateCopy (happy path + error), saveCopyVariant (happy path + error).

let mockBanners: any[] = [];
let mockShouldError = false;
let mockCopyVariants: any[] = [
  {
    headline: 'Double Your Pipeline Today',
    subtext: 'Join 5,000 founders who closed more deals',
    cta: 'Start Free Trial',
  },
  {
    headline: 'Your Calendar, Fully Booked',
    subtext: 'Trusted by top SaaS teams to drive signups',
    cta: 'Get Started Now',
  },
  {
    headline: 'What If Your Signature Sold?',
    subtext: 'Discover how email signatures become pipelines',
    cta: 'See How It Works',
  },
];

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [...mockBanners], error: null }),
      }),
      update: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          if (mockShouldError) {
            return Promise.resolve({ error: { message: 'Update error' } });
          }
          const idx = mockBanners.findIndex((b: any) => b[col] === val);
          if (idx !== -1) mockBanners[idx] = { ...mockBanners[idx] };
          return Promise.resolve({ error: null });
        }),
      }),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockResolvedValue({ error: null }),
        in: jest.fn().mockResolvedValue({ error: null }),
      }),
    })),
    functions: {
      invoke: jest.fn().mockImplementation((fnName: string) => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Generation failed' } });
        }
        if (fnName === 'generate-banner-copy') {
          return Promise.resolve({ data: { variants: mockCopyVariants }, error: null });
        }
        return Promise.resolve({ data: null, error: null });
      }),
    },
  },
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: {
    getState: jest.fn(() => ({
      signatures: [],
      updateSignature: jest.fn().mockResolvedValue(undefined),
    })),
  },
}));

import { useBannerStore } from '../../lib/stores/banners';

const BASE_BANNER = {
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
  created_at: '2026-03-04T00:00:00Z',
  copy_headline: null,
  copy_subtext: null,
  copy_cta: null,
  copy_variants: null,
};

beforeEach(() => {
  mockBanners = [{ ...BASE_BANNER }];
  mockShouldError = false;

  useBannerStore.setState({
    banners: [
      {
        id: 'banner_1',
        prompt: 'Summer sale',
        stylePreset: 'professional',
        imageUrl: 'https://example.com/banner.png',
        thumbnailUrl: null,
        dimensions: '600x200',
        linkUrl: null,
        altText: 'Summer sale',
        isActive: true,
        abVariant: null,
        abTestId: null,
        impressions: 0,
        clicks: 0,
        status: 'active',
        signatureId: null,
        createdAt: '2026-03-04T00:00:00Z',
        copyHeadline: null,
        copySubtext: null,
        copyCta: null,
        copyVariants: null,
      },
    ],
    previewOptions: [],
    isLoading: false,
    isGenerating: false,
    isCopyGenerating: false,
    error: null,
  });
});

describe('banner store — AI copy', () => {
  describe('generateCopy', () => {
    it('calls generate-banner-copy edge function and returns variants', async () => {
      const variants = await useBannerStore
        .getState()
        .generateCopy('banner_1', 'Drive signups', 'SaaS founders', 'benefit');

      expect(variants).toHaveLength(3);
      expect(variants[0].headline).toBe('Double Your Pipeline Today');
      expect(variants[0].cta).toBe('Start Free Trial');
    });

    it('sets isCopyGenerating to false after success', async () => {
      await useBannerStore
        .getState()
        .generateCopy('banner_1', 'Drive signups', 'SaaS founders', 'urgency');

      expect(useBannerStore.getState().isCopyGenerating).toBe(false);
    });

    it('stores generated variants on the local banner record', async () => {
      await useBannerStore
        .getState()
        .generateCopy('banner_1', 'Boost CTR', 'Product designers', 'curiosity');

      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner).toBeDefined();
      expect(banner!.copyVariants).toHaveLength(3);
      expect(banner!.copyVariants![1].subtext).toBe('Trusted by top SaaS teams to drive signups');
    });

    it('throws and sets error on edge function failure', async () => {
      mockShouldError = true;

      await expect(
        useBannerStore.getState().generateCopy('banner_1', 'Goal', 'Audience', 'social_proof')
      ).rejects.toThrow('Generation failed');

      expect(useBannerStore.getState().isCopyGenerating).toBe(false);
      expect(useBannerStore.getState().error).toBe('Generation failed');
    });
  });

  describe('saveCopyVariant', () => {
    it('persists headline, subtext and cta to the banner record', async () => {
      const variant = {
        headline: 'Double Your Pipeline Today',
        subtext: 'Join 5,000 founders who closed more deals',
        cta: 'Start Free Trial',
      };

      await useBannerStore.getState().saveCopyVariant('banner_1', variant);

      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner!.copyHeadline).toBe('Double Your Pipeline Today');
      expect(banner!.copySubtext).toBe('Join 5,000 founders who closed more deals');
      expect(banner!.copyCta).toBe('Start Free Trial');
    });

    it('sets error on DB update failure without throwing', async () => {
      mockShouldError = true;

      await useBannerStore.getState().saveCopyVariant('banner_1', {
        headline: 'Headline',
        subtext: 'Subtext',
        cta: 'CTA',
      });

      // Should set error but not crash
      expect(useBannerStore.getState().error).toBe('Update error');
    });

    it('does not modify other banners when saving to one banner', async () => {
      // Add a second banner to state
      useBannerStore.setState((state) => ({
        banners: [
          ...state.banners,
          {
            ...state.banners[0],
            id: 'banner_2',
            prompt: 'Winter promo',
            copyHeadline: null,
            copySubtext: null,
            copyCta: null,
            copyVariants: null,
          },
        ],
      }));

      await useBannerStore.getState().saveCopyVariant('banner_1', {
        headline: 'Only Banner 1',
        subtext: 'Not banner 2',
        cta: 'Click Here',
      });

      const banner2 = useBannerStore.getState().banners.find((b) => b.id === 'banner_2');
      expect(banner2!.copyHeadline).toBeNull();
      expect(banner2!.copySubtext).toBeNull();
      expect(banner2!.copyCta).toBeNull();
    });
  });

  describe('initial state', () => {
    it('starts with isCopyGenerating false', () => {
      expect(useBannerStore.getState().isCopyGenerating).toBe(false);
    });
  });
});
