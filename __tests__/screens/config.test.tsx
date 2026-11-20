import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

const ConfigScreen = require('../../app/(tabs)/config/index').default;

describe('ConfigScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('presents grouped control sections for workspace, team, and account routes', () => {
    const screen = render(<ConfigScreen />);

    expect(screen.getByText('WORKSPACE CONTROL')).toBeTruthy();
    expect(screen.getByText('WORKSPACE')).toBeTruthy();
    expect(screen.getByText('TEAM + BRAND')).toBeTruthy();
    expect(screen.getByText('ACCOUNT')).toBeTruthy();
  });

  it('routes into the highest-priority config surfaces from grouped actions', () => {
    const screen = render(<ConfigScreen />);

    fireEvent.press(screen.getByText('SETTINGS'));
    fireEvent.press(screen.getByText('ORGANIZATION'));
    fireEvent.press(screen.getByText('UPGRADE'));

    expect(mockPush).toHaveBeenNthCalledWith(1, '/settings');
    expect(mockPush).toHaveBeenNthCalledWith(2, '/org');
    expect(mockPush).toHaveBeenNthCalledWith(3, '/paywall');
  });
});
