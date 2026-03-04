const mockClickRow = {
  id: 'click-1',
  variant_id: 'variant-1',
  tracking_slug: 'abc123',
  clicked_at: '2026-03-03T10:00:00Z',
  referrer: 'https://gmail.com',
  device_type: 'desktop',
  ip_hash: null,
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
};

const mockClickRow2 = {
  id: 'click-2',
  variant_id: 'variant-1',
  tracking_slug: 'abc123',
  clicked_at: '2026-03-03T11:00:00Z',
  referrer: null,
  device_type: 'mobile',
  ip_hash: null,
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        insert: jest.fn().mockReturnThis(),
        update: jest.fn().mockReturnThis(),
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        single: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: [mockClickRow, mockClickRow2], error: null });
      return chain;
    }),
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null }),
    },
  },
}));

import { useLinkTrackingStore } from '../../lib/stores/link-tracking';

beforeEach(() => {
  useLinkTrackingStore.setState({ clicks: {}, isLoading: false, error: null });
});

describe('link-tracking store', () => {
  describe('initial state', () => {
    it('starts with empty clicks record', () => {
      expect(useLinkTrackingStore.getState().clicks).toEqual({});
    });

    it('starts not loading', () => {
      expect(useLinkTrackingStore.getState().isLoading).toBe(false);
    });
  });

  describe('loadClicksForVariant', () => {
    it('returns click data with count and recentClicks', async () => {
      const result = await useLinkTrackingStore.getState().loadClicksForVariant('variant-1');

      expect(result.variantId).toBe('variant-1');
      expect(result.count).toBe(2);
      expect(result.recentClicks).toHaveLength(2);
    });

    it('maps click rows to camelCase SignatureClick', async () => {
      const result = await useLinkTrackingStore.getState().loadClicksForVariant('variant-1');

      const click = result.recentClicks[0];
      expect(click.id).toBe('click-1');
      expect(click.variantId).toBe('variant-1');
      expect(click.trackingSlug).toBe('abc123');
      expect(click.clickedAt).toBe('2026-03-03T10:00:00Z');
      expect(click.referrer).toBe('https://gmail.com');
      expect(click.deviceType).toBe('desktop');
    });

    it('stores result in clicks record keyed by variantId', async () => {
      await useLinkTrackingStore.getState().loadClicksForVariant('variant-1');

      const stored = useLinkTrackingStore.getState().clicks['variant-1'];
      expect(stored).toBeDefined();
      expect(stored.count).toBe(2);
    });

    it('sets isLoading false after load', async () => {
      await useLinkTrackingStore.getState().loadClicksForVariant('variant-1');
      expect(useLinkTrackingStore.getState().isLoading).toBe(false);
    });

    it('sets error and returns empty data when DB fails', async () => {
      const { supabase } = require('../../lib/supabase');
      supabase.from.mockImplementationOnce(() => {
        const chain: any = {
          select: jest.fn().mockReturnThis(),
          eq: jest.fn().mockReturnThis(),
          order: jest.fn().mockReturnThis(),
          limit: jest.fn().mockReturnThis(),
        };
        chain.then = (resolve: any) =>
          resolve({ data: null, error: { message: 'Click load error' } });
        return chain;
      });

      await useLinkTrackingStore.getState().loadClicksForVariant('variant-1');
      expect(useLinkTrackingStore.getState().error).toBe('Click load error');
      expect(useLinkTrackingStore.getState().isLoading).toBe(false);
    });
  });
});
