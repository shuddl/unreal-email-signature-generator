const mockVariantRow = {
  id: 'variant-1',
  user_id: 'user-123',
  signature_id: 'sig-1',
  name: 'Outbound v1',
  variant_type: 'outbound',
  html: '<p>Hello</p>',
  cta_type: 'book_call',
  cta_label: 'Book a Call',
  cta_destination_url: 'https://cal.com/test',
  tracking_slug: 'abc123',
  is_active: true,
  is_control: true,
  weight: 50,
  created_at: '2026-03-03T00:00:00Z',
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
        single: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: [mockVariantRow], error: null });
      return chain;
    }),
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null }),
    },
  },
}));

import { useSignatureVariantsStore } from '../../lib/stores/signature-variants';

beforeEach(() => {
  useSignatureVariantsStore.setState({ variants: [], isLoading: false, error: null });
});

describe('signature-variants store', () => {
  describe('initial state', () => {
    it('starts with empty variants', () => {
      expect(useSignatureVariantsStore.getState().variants).toEqual([]);
    });
  });

  describe('loadVariants', () => {
    it('maps variant rows to camelCase SignatureVariant', async () => {
      await useSignatureVariantsStore.getState().loadVariants('sig-1');

      const { variants } = useSignatureVariantsStore.getState();
      expect(variants).toHaveLength(1);
      expect(variants[0].id).toBe('variant-1');
      expect(variants[0].userId).toBe('user-123');
      expect(variants[0].signatureId).toBe('sig-1');
      expect(variants[0].name).toBe('Outbound v1');
      expect(variants[0].variantType).toBe('outbound');
      expect(variants[0].ctaType).toBe('book_call');
      expect(variants[0].ctaLabel).toBe('Book a Call');
      expect(variants[0].trackingSlug).toBe('abc123');
      expect(variants[0].isActive).toBe(true);
      expect(variants[0].isControl).toBe(true);
      expect(variants[0].weight).toBe(50);
    });

    it('sets isLoading false after load', async () => {
      await useSignatureVariantsStore.getState().loadVariants('sig-1');
      expect(useSignatureVariantsStore.getState().isLoading).toBe(false);
    });
  });

  describe('createVariant', () => {
    it('calls insert on signature_variants table', async () => {
      const { supabase } = require('../../lib/supabase');
      await useSignatureVariantsStore.getState().createVariant({
        userId: 'user-123',
        signatureId: 'sig-1',
        name: 'New Variant',
        variantType: 'outbound',
        html: '<p>Test</p>',
        ctaType: 'book_call',
        ctaLabel: 'Book a Call',
        ctaDestinationUrl: 'https://cal.com/test',
        trackingSlug: 'xyz789',
        isActive: true,
        isControl: false,
        weight: 50,
      });
      expect(supabase.from).toHaveBeenCalledWith('signature_variants');
    });
  });

  describe('toggleVariant', () => {
    it('updates isActive in local state', async () => {
      useSignatureVariantsStore.setState({
        variants: [
          {
            id: 'variant-1',
            userId: 'user-123',
            signatureId: 'sig-1',
            name: 'Outbound v1',
            variantType: 'outbound',
            html: '<p>Hello</p>',
            ctaType: 'book_call',
            ctaLabel: 'Book a Call',
            ctaDestinationUrl: 'https://cal.com/test',
            trackingSlug: 'abc123',
            isActive: true,
            isControl: true,
            weight: 50,
            createdAt: '2026-03-03T00:00:00Z',
          },
        ],
      });

      await useSignatureVariantsStore.getState().toggleVariant('variant-1', false);

      const variant = useSignatureVariantsStore
        .getState()
        .variants.find((v) => v.id === 'variant-1');
      expect(variant!.isActive).toBe(false);
    });
  });

  describe('deleteVariant', () => {
    it('removes variant from local state', async () => {
      useSignatureVariantsStore.setState({
        variants: [
          {
            id: 'variant-1',
            userId: 'user-123',
            signatureId: 'sig-1',
            name: 'Outbound v1',
            variantType: 'outbound',
            html: '<p>Hello</p>',
            ctaType: null,
            ctaLabel: null,
            ctaDestinationUrl: null,
            trackingSlug: null,
            isActive: true,
            isControl: false,
            weight: 50,
            createdAt: '2026-03-03T00:00:00Z',
          },
        ],
      });

      await useSignatureVariantsStore.getState().deleteVariant('variant-1');
      expect(useSignatureVariantsStore.getState().variants).toHaveLength(0);
    });
  });
});
