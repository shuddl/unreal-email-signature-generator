import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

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
      blocks: [],
      isLoading: false,
      error: null,
      createBlock: jest.fn().mockResolvedValue('new-id'),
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

const CountdownScreen = require('../../app/dynamic/countdown').default;

describe('Countdown Config Screen', () => {
  it('renders target date input', () => {
    const { getByText } = render(<CountdownScreen />);
    expect(getByText('TARGET DATE (ISO 8601)')).toBeTruthy();
  });

  it('renders label input', () => {
    const { getByPlaceholderText } = render(<CountdownScreen />);
    expect(getByPlaceholderText('e.g., Product Launch')).toBeTruthy();
  });

  it('renders disabled-state guidance before a target date is entered', () => {
    const { getByText } = render(<CountdownScreen />);
    expect(getByText('Enter a target date to save this countdown block.')).toBeTruthy();
  });

  it('renders create button', () => {
    const { getByText } = render(<CountdownScreen />);
    expect(getByText('SAVE COUNTDOWN')).toBeTruthy();
  });

  it('calls createBlock on submit', async () => {
    const createBlock = jest.fn().mockResolvedValue('new-id');
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ createBlock, isLoading: false });

    const { getByPlaceholderText, getByText } = render(<CountdownScreen />);
    fireEvent.changeText(getByPlaceholderText('2026-03-15T00:00:00Z'), '2026-04-01T00:00:00Z');
    fireEvent.press(getByText('SAVE COUNTDOWN'));

    await waitFor(() => {
      expect(createBlock).toHaveBeenCalledWith(
        'countdown',
        expect.objectContaining({ targetDate: '2026-04-01T00:00:00Z' })
      );
    });
  });

  it('shows an inline error card when createBlock rejects', async () => {
    const createBlock = jest.fn().mockRejectedValue(new Error('Creation failed from API'));
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ createBlock, isLoading: false });

    const { getByPlaceholderText, getByText } = render(<CountdownScreen />);
    fireEvent.changeText(getByPlaceholderText('2026-03-15T00:00:00Z'), '2026-04-01T00:00:00Z');
    fireEvent.press(getByText('SAVE COUNTDOWN'));

    await waitFor(() => {
      expect(createBlock).toHaveBeenCalled();
      expect(getByText('Countdown creation failed')).toBeTruthy();
      expect(getByText('Creation failed from API')).toBeTruthy();
    });
  });
});
