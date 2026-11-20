import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/banners', () => {
  const { create } = require('zustand');
  return {
    useBannerStore: create(() => ({
      banners: [
        {
          id: 'b1',
          prompt: 'Summer sale 50% off',
          stylePreset: 'professional',
          imageUrl: 'https://example.com/banner.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: null,
          abTestId: null,
          impressions: 42,
          clicks: 10,
          status: 'active',
          signatureId: null,
          createdAt: '2026-02-23T00:00:00Z',
          copyHeadline: null,
          copySubtext: null,
          copyCta: null,
          copyVariants: null,
        },
        {
          id: 'b2',
          prompt: 'Winter promo 30% off',
          stylePreset: 'bold',
          imageUrl: 'https://example.com/b2.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: null,
          abTestId: null,
          impressions: 0,
          clicks: 0,
          status: 'active',
          signatureId: null,
          createdAt: '2026-03-01T00:00:00Z',
          copyHeadline: null,
          copySubtext: null,
          copyCta: null,
          copyVariants: null,
        },
      ],
      isLoading: false,
      loadBanners: jest.fn(),
      toggleActive: jest.fn(),
      assignToSignature: jest.fn(),
      deleteBanner: jest.fn(),
      createABTest: jest.fn().mockResolvedValue('ab-test-id'),
      resolveABWinner: jest.fn().mockResolvedValue(null),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [{ id: 'sig_1', name: 'Work Sig' }],
      loadSignatures: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'b1' }),
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

import BannerDetailScreen from '../../app/banner/[id]';

describe('BannerDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
  });

  it('renders banner prompt', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Summer sale 50% off')).toBeTruthy();
  });

  it('renders impression, click counts, and CTR', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('42')).toBeTruthy();
    expect(getByText('10')).toBeTruthy();
    expect(getByText('23.8%')).toBeTruthy();
  });

  it('renders signature assignment chips', () => {
    // sig.name is uppercased via .toUpperCase() in the chip renderer
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('WORK SIG')).toBeTruthy();
  });

  it('renders toggle and delete buttons', () => {
    // Button component calls label.toUpperCase()
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('DEACTIVATE')).toBeTruthy();
    expect(getByText('DELETE BANNER')).toBeTruthy();
  });

  it('shows Start A/B Test section when candidates exist', () => {
    // Section label is rendered via Text component (uppercased in the screen directly)
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('START A/B TEST')).toBeTruthy();
    // candidate prompt is sliced to 30 chars: 'Winter promo 30% off' (20 chars, no ellipsis)
    expect(getByText('Winter promo 30% off')).toBeTruthy();
  });

  it('shows A/B Test section when banner is in a test', () => {
    const { useBannerStore } = require('../../lib/stores/banners');
    useBannerStore.setState({
      banners: [
        {
          id: 'b1',
          prompt: 'Summer sale 50% off',
          stylePreset: 'professional',
          imageUrl: 'https://example.com/banner.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: 'A',
          abTestId: 'test-123',
          impressions: 600,
          clicks: 30,
          status: 'active',
          signatureId: null,
          createdAt: '2026-02-23T00:00:00Z',
          copyHeadline: null,
          copySubtext: null,
          copyCta: null,
          copyVariants: null,
        },
        {
          id: 'b2',
          prompt: 'Winter promo',
          stylePreset: 'bold',
          imageUrl: 'https://example.com/b2.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: 'B',
          abTestId: 'test-123',
          impressions: 550,
          clicks: 22,
          status: 'active',
          signatureId: null,
          createdAt: '2026-03-01T00:00:00Z',
          copyHeadline: null,
          copySubtext: null,
          copyCta: null,
          copyVariants: null,
        },
      ],
    });

    const { getByText } = render(<BannerDetailScreen />);
    // Section label rendered directly as 'A/B TEST' in the screen
    expect(getByText('A/B TEST')).toBeTruthy();
    // Button label uppercased by Button component
    expect(getByText('CHECK FOR WINNER')).toBeTruthy();
  });

  it('falls back to the banners list when the header back action has no history', () => {
    const { getByText } = render(<BannerDetailScreen />);

    fireEvent.press(getByText('< BACK'));

    expect(mockReplace).toHaveBeenCalledWith('/banners');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
