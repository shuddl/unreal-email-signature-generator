import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockAuthState = {
  isAuthenticated: false,
};

jest.mock('../..//lib/stores/auth', () => ({
  useAuthStore: (selector: (state: typeof mockAuthState) => unknown) => selector(mockAuthState),
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: require('zustand').create(() => ({
    signatures: [] as { id: string }[],
    isLoading: false,
    error: null as string | null,
    loadSignatures: jest.fn().mockResolvedValue(undefined),
  })),
}));

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = require('react-native');
    return <Text>{`REDIRECT:${href}`}</Text>;
  },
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

const RootIndexScreen = require('../../app/index').default;

describe('RootIndexScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = false;
    useSignatureStore.setState({
      signatures: [],
      isLoading: false,
      error: null,
      loadSignatures: jest.fn().mockResolvedValue(undefined),
    });
  });

  it('redirects unauthenticated users to login', () => {
    const screen = render(<RootIndexScreen />);
    expect(screen.getByText('REDIRECT:/(auth)/login')).toBeTruthy();
  });

  it('renders a loading state while the authenticated workspace is restoring', () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = true;
    useSignatureStore.setState({
      isLoading: true,
      loadSignatures: jest.fn(() => new Promise(() => {})),
    });

    const screen = render(<RootIndexScreen />);
    expect(screen.getByText('Loading your workspace')).toBeTruthy();
    expect(screen.getByText('LOADING WORKSPACE...')).toBeTruthy();
  });

  it('renders a retryable route-level error state when workspace restore fails', async () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = true;
    const loadSignatures = jest.fn().mockImplementation(async () => {
      useSignatureStore.setState({ isLoading: false, error: 'Load failed', signatures: [] });
    });
    useSignatureStore.setState({ loadSignatures });

    const screen = render(<RootIndexScreen />);
    await waitFor(() => expect(loadSignatures).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Workspace failed to load')).toBeTruthy());

    fireEvent.press(screen.getByText('RETRY WORKSPACE'));
    expect(loadSignatures).toHaveBeenCalledTimes(2);
  });

  it('lets the user continue to setup from the workspace error state', async () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = true;
    useSignatureStore.setState({
      loadSignatures: jest.fn().mockImplementation(async () => {
        useSignatureStore.setState({ isLoading: false, error: 'Load failed', signatures: [] });
      }),
    });

    const screen = render(<RootIndexScreen />);
    await waitFor(() => expect(screen.getByText('Workspace failed to load')).toBeTruthy());

    fireEvent.press(screen.getByText('CONTINUE TO SETUP'));
    await waitFor(() => expect(screen.getByText('REDIRECT:/setup')).toBeTruthy());
  });

  it('redirects authenticated users without signatures to setup after restore', async () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = true;
    useSignatureStore.setState({
      loadSignatures: jest.fn().mockImplementation(async () => {
        useSignatureStore.setState({ isLoading: false, error: null, signatures: [] });
      }),
    });

    const screen = render(<RootIndexScreen />);
    await waitFor(() =>
      expect(useSignatureStore.getState().loadSignatures).toHaveBeenCalledTimes(1)
    );
    await waitFor(() => expect(screen.getByText('REDIRECT:/setup')).toBeTruthy());
  });

  it('redirects authenticated users with signatures to the signatures tab after restore', async () => {
    const { useSignatureStore } = require('../../lib/stores/signatures');
    mockAuthState.isAuthenticated = true;
    useSignatureStore.setState({
      loadSignatures: jest.fn().mockImplementation(async () => {
        useSignatureStore.setState({
          isLoading: false,
          error: null,
          signatures: [{ id: 'sig-1' }],
        });
      }),
    });

    const screen = render(<RootIndexScreen />);
    await waitFor(() =>
      expect(useSignatureStore.getState().loadSignatures).toHaveBeenCalledTimes(1)
    );
    await waitFor(() => expect(screen.getByText('REDIRECT:/(tabs)/signatures')).toBeTruthy());
  });
});
