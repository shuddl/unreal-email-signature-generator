import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';

const mockLoadProfile = jest.fn().mockResolvedValue(undefined);
const mockAgentProfileState = {
  profile: null,
  isLoading: false,
  error: null as string | null,
};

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
      get profile() {
        return mockAgentProfileState.profile;
      },
      get isLoading() {
        return mockAgentProfileState.isLoading;
      },
      get error() {
        return mockAgentProfileState.error;
      },
      loadProfile: mockLoadProfile,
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

const AgentSetupScreen = require('../../app/agent/index').default;

describe('AgentSetupScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAgentProfileState.profile = null;
    mockAgentProfileState.isLoading = false;
    mockAgentProfileState.error = null;
  });

  async function renderScreen() {
    const screen = render(<AgentSetupScreen />);
    await waitFor(() => expect(screen.getByText("What's your role?")).toBeTruthy());
    return screen;
  }

  it('renders without crashing', async () => {
    const { toJSON } = await renderScreen();
    expect(toJSON()).toBeTruthy();
  });

  it('shows role selection step text', async () => {
    const { getByText } = await renderScreen();
    expect(getByText("What's your role?")).toBeTruthy();
  });

  it('shows role options', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('Founder')).toBeTruthy();
    expect(getByText('Coach')).toBeTruthy();
  });

  it('renders step subtitle', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('Pick the mode that fits your business')).toBeTruthy();
  });

  it('uses canonical selection-card styling on the setup step', async () => {
    const screen = await renderScreen();

    const founderCard = screen.getByTestId('agent-setup-role-founder');
    const coachCard = screen.getByTestId('agent-setup-role-coach');
    const founderStyle = StyleSheet.flatten(founderCard.props.style);
    const coachStyle = StyleSheet.flatten(coachCard.props.style);

    expect(founderStyle.backgroundColor).toBe(designColors.coralMuted);
    expect(founderStyle.borderRadius).toBe(0);
    expect(founderStyle.minHeight).toBe(44);

    expect(coachStyle.backgroundColor).toBe(designColors.surface);
    expect(coachStyle.borderRadius).toBe(0);
    expect(coachStyle.minHeight).toBe(44);
  });

  it('renders a retryable route-level error state when agent setup fails to load', async () => {
    mockAgentProfileState.error = 'Load failed';

    const screen = render(<AgentSetupScreen />);

    await waitFor(() => expect(screen.getByText('Agent setup failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry agent setup'));

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
  });
});
