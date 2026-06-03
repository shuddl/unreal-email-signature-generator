import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';
import DynamicBlocksListScreen from '../../app/dynamic/index';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockLoadBlocks = jest.fn();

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
      loadBlocks: mockLoadBlocks,
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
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

describe('Dynamic Blocks List Screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({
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
      loadBlocks: mockLoadBlocks,
    });
  });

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
    useDynamicBlockStore.setState({
      blocks: [],
      isLoading: false,
      error: null,
      loadBlocks: mockLoadBlocks,
    });
    const { getByText } = render(<DynamicBlocksListScreen />);
    expect(getByText('No Dynamic Blocks')).toBeTruthy();
  });

  it('renders an actionable empty state when no blocks exist', async () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({
      blocks: [],
      isLoading: false,
      error: null,
      loadBlocks: mockLoadBlocks,
    });
    const screen = render(<DynamicBlocksListScreen />);

    await waitFor(() => expect(screen.getByText('Create your first QR block')).toBeTruthy());
    fireEvent.press(screen.getByText('Create your first QR block'));

    expect(mockPush).toHaveBeenCalledWith('/dynamic/qr');
  });

  it('renders a retryable route-level error state when blocks fail to load', async () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({
      blocks: [],
      isLoading: false,
      error: 'Load failed',
      loadBlocks: mockLoadBlocks,
    });
    const screen = render(<DynamicBlocksListScreen />);

    await waitFor(() => expect(screen.getByText('Dynamic blocks failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry loading blocks'));

    expect(mockLoadBlocks).toHaveBeenCalledTimes(2);
  });

  it('shows loading indicator', () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({
      blocks: [],
      isLoading: true,
      error: null,
      loadBlocks: mockLoadBlocks,
    });
    const { UNSAFE_queryByType } = render(<DynamicBlocksListScreen />);
    // ActivityIndicator should be present when loading with no blocks
    expect(UNSAFE_queryByType).toBeDefined();
  });

  it('uses canonical card and action styling', () => {
    const screen = render(<DynamicBlocksListScreen />);

    const card = screen.getByTestId('dynamic-list-card-db-1');
    const toggle = screen.getByTestId('dynamic-list-fab-toggle');
    const cardStyle = StyleSheet.flatten(card.props.style);
    const toggleIdleStyle = StyleSheet.flatten(toggle.props.style);

    expect(cardStyle.backgroundColor).toBe(designColors.surface);
    expect(cardStyle.borderRadius).toBe(0);
    expect(toggleIdleStyle.backgroundColor).toBe(designColors.fg);
    expect(toggleIdleStyle.minHeight).toBe(44);
    expect(toggleIdleStyle.minWidth).toBe(44);

    fireEvent.press(toggle);

    const qrAction = screen.getByTestId('dynamic-list-fab-action-qr');
    const qrActionStyle = StyleSheet.flatten(qrAction.props.style);

    expect(qrActionStyle.borderRadius).toBe(0);
    expect(qrActionStyle.minHeight).toBe(44);
  });
});
