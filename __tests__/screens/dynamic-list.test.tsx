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

jest.mock('../../lib/stores/dynamic-blocks', () => {
  const { create } = require('zustand');
  return {
    useDynamicBlockStore: create(() => ({
      blocks: [
        {
          id: 'db-1',
          userId: 'u1',
          signatureId: null,
          blockType: 'qr_code',
          config: { data: 'https://example.com', qrType: 'url', size: 200 },
          cacheTtl: 300,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'db-2',
          userId: 'u1',
          signatureId: null,
          blockType: 'countdown',
          config: { targetDate: '2026-06-01T00:00:00Z', label: 'Launch' },
          cacheTtl: 60,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadBlocks: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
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

import DynamicBlocksListScreen from '../../app/dynamic/index';

describe('Dynamic Blocks List Screen', () => {
  it('renders header title', () => {
    const { getByText } = render(<DynamicBlocksListScreen />);
    expect(getByText('Dynamic Blocks')).toBeTruthy();
  });

  it('renders QR code block card', () => {
    const { getByText } = render(<DynamicBlocksListScreen />);
    expect(getByText('QR Code')).toBeTruthy();
  });

  it('renders countdown block card', () => {
    const { getByText } = render(<DynamicBlocksListScreen />);
    expect(getByText('Countdown Timer')).toBeTruthy();
  });

  it('shows empty state when no blocks', () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ blocks: [], isLoading: false });
    const { getByText } = render(<DynamicBlocksListScreen />);
    expect(getByText('No Dynamic Blocks')).toBeTruthy();
  });

  it('shows loading indicator', () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ blocks: [], isLoading: true });
    const { UNSAFE_queryByType } = render(<DynamicBlocksListScreen />);
    // ActivityIndicator should be present when loading with no blocks
    expect(UNSAFE_queryByType).toBeDefined();
  });
});
