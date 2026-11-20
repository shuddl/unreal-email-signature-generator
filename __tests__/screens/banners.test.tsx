import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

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

const BannersScreen = require('../../app/(tabs)/banners/index').default;
const { useBannerStore } = require('../../lib/stores/banners');

describe('BannersScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useBannerStore.setState({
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
    });
  });

  it('renders loading state', () => {
    useBannerStore.setState({ isLoading: true, banners: [] });
    const { getByTestId, getByText } = render(<BannersScreen />);
    expect(getByTestId('banners-loading')).toBeTruthy();
    expect(getByText('LOADING BANNERS...')).toBeTruthy();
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

  it('renders a retryable route-level error state', () => {
    const loadBanners = jest.fn();
    useBannerStore.setState({
      isLoading: false,
      banners: [],
      error: 'Something broke',
      loadBanners,
    });
    const { getByText } = render(<BannersScreen />);
    expect(getByText('Banners failed to load')).toBeTruthy();
    fireEvent.press(getByText('RETRY BANNERS'));

    expect(loadBanners).toHaveBeenCalledTimes(2);
  });

  it('shows inline copy-sheet validation when no banner goal is provided', () => {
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

    const { getByTestId, getByText } = render(<BannersScreen />);
    fireEvent.press(getByTestId('ai-copy-chip-b1'));
    fireEvent.press(getByTestId('generate-copy-btn'));

    expect(getByText('Add a banner goal first')).toBeTruthy();
    expect(
      getByText('Describe what you want the banner to achieve before generating copy.')
    ).toBeTruthy();
  });
});
