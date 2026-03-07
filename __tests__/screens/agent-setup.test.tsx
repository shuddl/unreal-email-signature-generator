import React from 'react';
import { render, waitFor } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'u-1' } } }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      upsert: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

jest.mock('../../lib/stores/agent-profile', () => {
  const { create } = require('zustand');
  return {
    useAgentProfileStore: create(() => ({
      profile: null,
      isLoading: false,
      error: null,
      loadProfile: jest.fn().mockResolvedValue(undefined),
      saveProfile: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('../../lib/stores/plan', () => {
  const { create } = require('zustand');
  return {
    usePlanStore: create(() => ({
      tier: 'pro',
      limits: { agentEnabled: true },
      isLoading: false,
      loadPlan: jest.fn(),
      canUseFeature: jest.fn().mockReturnValue(true),
    })),
  };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('../../components/ui', () => {
  const { Text: RNText, View } = require('react-native');
  return {
    Text: ({ children }: any) => <RNText>{children}</RNText>,
    Button: ({ label, onPress }: any) => (
      <RNText onPress={onPress}>{label}</RNText>
    ),
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Card: ({ children }: any) => <View>{children}</View>,
    Divider: () => null,
  };
});

import AgentSetupScreen from '../../app/agent/index';

describe('AgentSetupScreen', () => {
  it('renders without crashing', () => {
    const { toJSON } = render(<AgentSetupScreen />);
    expect(toJSON()).toBeTruthy();
  });

  it('shows role selection step text', async () => {
    const { getByText } = render(<AgentSetupScreen />);
    await waitFor(() => expect(getByText("What's your role?")).toBeTruthy());
  });

  it('shows role options', async () => {
    const { getByText } = render(<AgentSetupScreen />);
    await waitFor(() => expect(getByText('Founder')).toBeTruthy());
    expect(getByText('Coach')).toBeTruthy();
  });

  it('renders step subtitle', async () => {
    const { getByText } = render(<AgentSetupScreen />);
    await waitFor(() =>
      expect(getByText('Pick the mode that fits your business')).toBeTruthy()
    );
  });
});
