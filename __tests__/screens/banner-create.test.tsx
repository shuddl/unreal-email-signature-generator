import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
      delete: jest.fn().mockReturnValue({
        in: jest.fn().mockResolvedValue({ error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/banners', () => {
  const { create } = require('zustand');
  return {
    useBannerStore: create(() => ({
      isGenerating: false,
      error: null,
      previewOptions: [],
      generateBannerOptions: jest.fn(),
      selectBannerOption: jest.fn(),
      clearPreviewOptions: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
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

import BannerCreateScreen from '../../app/banner/create';

describe('BannerCreateScreen', () => {
  beforeEach(() => {
    const { useBannerStore } = require('../../lib/stores/banners');
    useBannerStore.setState({
      isGenerating: false,
      error: null,
      previewOptions: [],
      generateBannerOptions: jest.fn(),
      selectBannerOption: jest.fn(),
      clearPreviewOptions: jest.fn(),
    });
  });

  it('renders prompt input', () => {
    const { getByPlaceholderText } = render(<BannerCreateScreen />);
    expect(getByPlaceholderText(/summer sale/i)).toBeTruthy();
  });

  it('renders style preset chips', () => {
    // STYLE_PRESETS labels are uppercased via .toUpperCase() in the chip renderer
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('PROFESSIONAL')).toBeTruthy();
    expect(getByText('CREATIVE')).toBeTruthy();
    expect(getByText('MINIMAL')).toBeTruthy();
  });

  it('renders generate 4 options button', () => {
    // Button component calls label.toUpperCase()
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('GENERATE 4 OPTIONS')).toBeTruthy();
  });

  it('shows generating state with 4-option message', () => {
    const { useBannerStore } = require('../../lib/stores/banners');
    useBannerStore.setState({ isGenerating: true });
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('GENERATING...')).toBeTruthy();
  });

  it('renders character counter for prompt input', () => {
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('0/500')).toBeTruthy();
  });

  it('shows disabled guidance before generation input is provided', () => {
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('Describe the goal, audience, or offer to unlock generation.')).toBeTruthy();
  });

  it('shows inline generation error banner when generation fails', async () => {
    const { useBannerStore } = require('../../lib/stores/banners');
    useBannerStore.setState({
      generateBannerOptions: jest.fn().mockRejectedValue(new Error('generation offline')),
    });

    const { getByPlaceholderText, getByText } = render(<BannerCreateScreen />);
    fireEvent.changeText(getByPlaceholderText(/summer sale/i), 'Launch a spring sale banner');
    fireEvent.press(getByText('GENERATE 4 OPTIONS'));

    await waitFor(() => {
      expect(getByText('Banner generation failed')).toBeTruthy();
    });

    expect(getByText('generation offline')).toBeTruthy();
  });
});
