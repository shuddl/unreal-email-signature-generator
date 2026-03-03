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
          impressions: 42,
          clicks: 10,
          status: 'active',
          signatureId: null,
          createdAt: '2026-02-23T00:00:00Z',
        },
      ],
      isLoading: false,
      loadBanners: jest.fn(),
      toggleActive: jest.fn(),
      assignToSignature: jest.fn(),
      deleteBanner: jest.fn(),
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
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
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
  it('renders banner prompt', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Summer sale 50% off')).toBeTruthy();
  });

  it('renders impression and click counts', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('42')).toBeTruthy();
    expect(getByText('10')).toBeTruthy();
  });

  it('renders signature assignment chips', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Work Sig')).toBeTruthy();
  });

  it('renders toggle and delete buttons', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Deactivate')).toBeTruthy();
    expect(getByText('Delete')).toBeTruthy();
  });
});
