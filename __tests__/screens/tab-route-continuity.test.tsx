// These screens render menu items conditionally on feature flags. The
// continuity test exercises the flagged-on configuration so opt in.
process.env.EXPO_PUBLIC_FEATURE_AGENT = 'true';
process.env.EXPO_PUBLIC_FEATURE_CAMPAIGNS = 'true';
process.env.EXPO_PUBLIC_FEATURE_AUTOMATIONS = 'true';
process.env.EXPO_PUBLIC_FEATURE_ORG = 'true';
process.env.EXPO_PUBLIC_FEATURE_CRM = 'true';

import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockCreateSignature = jest.fn().mockResolvedValue('sig-new');

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: (
    selector: (state: { createSignature: typeof mockCreateSignature }) => unknown
  ) =>
    selector({
      createSignature: mockCreateSignature,
    }),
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

const CreateScreen = require('../../app/(tabs)/create/index').default;
const CommandScreen = require('../../app/(tabs)/command/index').default;
const ConfigScreen = require('../../app/(tabs)/config/index').default;

describe('Tab Route Continuity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('routes from Create tab to Dynamic Blocks', () => {
    const { getByText } = render(<CreateScreen />);
    fireEvent.press(getByText('Dynamic Blocks'));
    expect(mockPush).toHaveBeenCalledWith('/dynamic');
  });

  it('routes from Create tab to a real editor draft', async () => {
    const { getByText } = render(<CreateScreen />);
    fireEvent.press(getByText('Editor'));

    await waitFor(() => expect(mockCreateSignature).toHaveBeenCalledWith('My Signature'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/editor/sig-new'));
  });

  it('routes from Command tab to Automations', () => {
    const { getByText } = render(<CommandScreen />);
    fireEvent.press(getByText('Automations'));
    expect(mockPush).toHaveBeenCalledWith('/automations');
  });

  it('routes from Config tab to Org, Integrations, and Paywall', () => {
    const { getByText } = render(<ConfigScreen />);

    fireEvent.press(getByText('ORGANIZATION'));
    expect(mockPush).toHaveBeenCalledWith('/org');

    fireEvent.press(getByText('INTEGRATIONS'));
    expect(mockPush).toHaveBeenCalledWith('/integrations');

    fireEvent.press(getByText('UPGRADE'));
    expect(mockPush).toHaveBeenCalledWith('/paywall');
  });
});
