import React from 'react';
import { render } from '@testing-library/react-native';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'sig-1' }),
  useRouter: () => ({ back: mockBack }),
  Stack: {
    Screen: () => null,
  },
}));

const mockLoadVersions = jest.fn();
const mockRollbackToVersion = jest.fn().mockResolvedValue(undefined);

jest.mock('../../lib/stores/versions', () => ({
  useVersionStore: jest.fn((selector: any) => {
    const state = {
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
        {
          id: 'ver-0',
          signatureId: 'sig-1',
          version: 1,
          config: {} as any,
          html: '<div>v1</div>',
          changeSummary: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadVersions: mockLoadVersions,
      rollbackToVersion: mockRollbackToVersion,
    };
    return selector(state);
  }),
}));


import VersionHistoryScreen from '../../app/signature/[id]/versions';

describe('VersionHistoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders version list', () => {
    const { getByText } = render(<VersionHistoryScreen />);
    expect(getByText('Version History')).toBeTruthy();
    expect(getByText('Updated styles')).toBeTruthy();
  });

  it('calls loadVersions on mount', () => {
    render(<VersionHistoryScreen />);
    expect(mockLoadVersions).toHaveBeenCalledWith('sig-1');
  });

  it('shows version numbers', () => {
    const { getByText } = render(<VersionHistoryScreen />);
    expect(getByText('v2')).toBeTruthy();
    expect(getByText('v1')).toBeTruthy();
  });
});
