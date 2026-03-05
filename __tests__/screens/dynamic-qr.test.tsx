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

import QrScreen from '../../app/dynamic/qr';

describe('QR Code Config Screen', () => {
  it('renders QR type selector', () => {
    // QR type chips render labels uppercased via .toUpperCase()
    const { getByText } = render(<QrScreen />);
    expect(getByText('URL')).toBeTruthy();
    expect(getByText('VCARD (CONTACT)')).toBeTruthy();
    expect(getByText('PLAIN TEXT')).toBeTruthy();
  });

  it('renders data input field', () => {
    const { getByPlaceholderText } = render(<QrScreen />);
    expect(getByPlaceholderText('Enter URL')).toBeTruthy();
  });

  it('renders create button', () => {
    // Button component uppercases the label prop
    const { getByText } = render(<QrScreen />);
    expect(getByText('SAVE QR BLOCK')).toBeTruthy();
  });

  it('calls createBlock on submit', async () => {
    const createBlock = jest.fn().mockResolvedValue('new-id');
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ createBlock, isLoading: false });

    const { getByPlaceholderText, getByText } = render(<QrScreen />);
    fireEvent.changeText(getByPlaceholderText('Enter URL'), 'https://example.com');
    fireEvent.press(getByText('SAVE QR BLOCK'));

    await waitFor(() => {
      expect(createBlock).toHaveBeenCalledWith(
        'qr_code',
        expect.objectContaining({ data: 'https://example.com', qrType: 'url' })
      );
    });
  });
});
