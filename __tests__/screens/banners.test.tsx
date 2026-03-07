import React from 'react';
import { render } from '@testing-library/react-native';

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
      banners: [],
      isLoading: false,
      isGenerating: false,
      isCopyGenerating: false,
      error: null,
      loadBanners: jest.fn(),
      generateBanner: jest.fn(),
      deleteBanner: jest.fn(),
      toggleActive: jest.fn(),
      assignToSignature: jest.fn(),
      generateCopy: jest.fn().mockResolvedValue([]),
      saveCopyVariant: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

import BannersScreen from '../../app/(tabs)/banners/index';
import { useBannerStore } from '../../lib/stores/banners';

describe('BannersScreen', () => {
  it('renders loading state', () => {
    useBannerStore.setState({ isLoading: true, banners: [] });
    const { getByTestId } = render(<BannersScreen />);
    expect(getByTestId('banners-loading')).toBeTruthy();
  });

  it('renders empty state when no banners', () => {
    useBannerStore.setState({ isLoading: false, banners: [] });
    const { getByText } = render(<BannersScreen />);
    // EmptyState message is "NO BANNERS." in the new screen
    expect(getByText('NO BANNERS.')).toBeTruthy();
  });

  it('renders banner cards when data exists', () => {
    useBannerStore.setState({
      isLoading: false,
      banners: [
        {
          id: 'b1',
          prompt: 'Summer sale',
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
          copyVariants: null,
          copyHeadline: null,
          copySubtext: null,
          copyCta: null,
        },
      ],
    });
    const { getByText } = render(<BannersScreen />);
    // BannerCard renders item.prompt directly
    expect(getByText('Summer sale')).toBeTruthy();
  });

  it('renders error state', () => {
    useBannerStore.setState({ isLoading: false, banners: [], error: 'Something broke' });
    const { getByText } = render(<BannersScreen />);
    // Error renders item text directly
    expect(getByText('Something broke')).toBeTruthy();
  });
});
