import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const { View } = require('react-native');
  const BottomSheet = React.forwardRef(function BottomSheetMock(
    { children }: { children?: React.ReactNode },
    _ref: React.ForwardedRef<unknown>
  ) {
    return <View>{children}</View>;
  });
  BottomSheet.displayName = 'BottomSheet';
  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetView: ({ children }: any) => <View>{children}</View>,
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [
        {
          id: 'sig-1',
          name: 'Founder Signature',
          config: { blocks: [{ id: 'identity-1' }] },
          html: '<table></table>',
          version: 3,
          isDefault: true,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-02-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadSignatures: jest.fn(),
      createSignature: jest.fn().mockResolvedValue('sig-new'),
      deleteSignature: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('../../lib/stores/install', () => ({
  useInstallStore: (selector: any) =>
    selector({
      copySignatureHTML: jest.fn(),
    }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
  };
});

const SignaturesScreen = require('../../app/(tabs)/signatures/index').default;

describe('SignaturesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useSignatureStore } = require('../../lib/stores/signatures');
    useSignatureStore.setState({
      signatures: [
        {
          id: 'sig-1',
          name: 'Founder Signature',
          config: { blocks: [{ id: 'identity-1' }] },
          html: '<table></table>',
          version: 3,
          isDefault: true,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-02-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
    });
  });

  it('renders a loading state when signatures are fetching', () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    useSignatureStore.setState({ signatures: [], isLoading: true, error: null });

    const screen = render(<SignaturesScreen />);
    expect(screen.getByText('Loading your signatures...')).toBeTruthy();
  });

  it('renders a retryable route-level error state when signatures fail to load', () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    const loadSignatures = jest.fn();
    useSignatureStore.setState({
      signatures: [],
      isLoading: false,
      error: 'Load failed',
      loadSignatures,
    });

    const screen = render(<SignaturesScreen />);
    expect(screen.getByText('Signatures failed to load')).toBeTruthy();
    fireEvent.press(screen.getByText('RETRY SIGNATURES'));

    expect(loadSignatures).toHaveBeenCalledTimes(2);
  });

  it('renders an empty state when no signatures exist', () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    useSignatureStore.setState({ signatures: [], isLoading: false, error: null });

    const screen = render(<SignaturesScreen />);
    expect(screen.getByText('Your first signature starts here.')).toBeTruthy();
    expect(screen.getByText('START FROM BLANK')).toBeTruthy();
  });

  it('renders existing signatures and lets the user start a new one', async () => {
    const screen = render(<SignaturesScreen />);

    expect(screen.getByText('Founder Signature')).toBeTruthy();
    expect(screen.getByText(/Updated (Jan 31|Feb 1)/)).toBeTruthy();
    expect(screen.queryByText('0 OPENS')).toBeNull();
    fireEvent.press(screen.getByText('START BLANK'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/editor/sig-new'));
  });

  it('keeps delete confirmation inside the action sheet instead of using a system alert', async () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    const deleteSignature = jest.fn().mockResolvedValue(undefined);
    useSignatureStore.setState({ deleteSignature });

    const screen = render(<SignaturesScreen />);

    fireEvent(screen.getByText('Founder Signature'), 'longPress');
    fireEvent.press(screen.getByText('Remove'));

    expect(screen.getByText('Delete Founder Signature?')).toBeTruthy();
    expect(
      screen.getByText(
        'This removes the draft, install guide, and version history from this workspace.'
      )
    ).toBeTruthy();

    fireEvent.press(screen.getByText('DELETE SIGNATURE'));

    await waitFor(() => {
      expect(deleteSignature).toHaveBeenCalledWith('sig-1');
    });
  });
});
