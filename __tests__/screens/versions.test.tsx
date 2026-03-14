import React from 'react';
import { ActivityIndicator } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockLoadVersions = jest.fn().mockResolvedValue(undefined);
const mockRollbackToVersion = jest.fn().mockResolvedValue(undefined);

let mockSignatureId: string | undefined = 'sig-1';
let mockVersionState: any = {};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: mockSignatureId }),
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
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

jest.mock('../../lib/stores/versions', () => ({
  useVersionStore: jest.fn((selector: (state: any) => unknown) => selector(mockVersionState)),
}));

const VersionHistoryScreen = require('../../app/signature/[id]/versions').default;

describe('VersionHistoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignatureId = 'sig-1';
    mockVersionState = {
      versions: [
        {
          id: 'ver-1',
          signatureId: 'sig-1',
          version: 2,
          config: {} as any,
          html: '<div>v2</div>',
          changeSummary: 'Updated styles',
          createdAt: '2026-01-02T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadVersions: (...args: any[]) => mockLoadVersions(...args),
      rollbackToVersion: (...args: any[]) => mockRollbackToVersion(...args),
    };
  });

  it('renders version list and loads on mount', async () => {
    const { getByText } = render(<VersionHistoryScreen />);

    await waitFor(() => {
      expect(mockLoadVersions).toHaveBeenCalledWith('sig-1');
    });

    expect(getByText('VERSION HISTORY')).toBeTruthy();
    expect(getByText('V2')).toBeTruthy();
    expect(getByText('Updated styles')).toBeTruthy();
  });

  it('renders loading state when store is loading and empty', () => {
    mockVersionState.versions = [];
    mockVersionState.isLoading = true;
    const { UNSAFE_getByType } = render(<VersionHistoryScreen />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
  });

  it('renders error state and retries', async () => {
    mockVersionState.versions = [];
    mockVersionState.error = 'load failed';
    const { getByText } = render(<VersionHistoryScreen />);

    await waitFor(() => {
      expect(getByText('LOAD FAILED')).toBeTruthy();
    });

    fireEvent.press(getByText('RETRY'));
    await waitFor(() => {
      expect(mockLoadVersions).toHaveBeenCalledTimes(2);
    });
  });

  it('handles invalid route params', () => {
    mockSignatureId = undefined;
    const { getByText } = render(<VersionHistoryScreen />);
    expect(getByText('INVALID SIGNATURE ROUTE.')).toBeTruthy();
    fireEvent.press(getByText('BACK TO SIGNATURES'));
    expect(mockReplace).toHaveBeenCalledWith('/signatures');
  });
});
