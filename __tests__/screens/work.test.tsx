import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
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

const WorkScreen = require('../../app/(tabs)/work/index').default;

describe('WorkScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('navigates to signatures and templates routes', () => {
    const { getByText } = render(<WorkScreen />);

    fireEvent.press(getByText('Signatures'));
    expect(mockPush).toHaveBeenCalledWith('/signatures');

    fireEvent.press(getByText('Templates'));
    expect(mockPush).toHaveBeenCalledWith('/templates');
  });
});
