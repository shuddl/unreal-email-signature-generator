import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockLoadProfile = jest.fn().mockResolvedValue(undefined);
const mockSaveProfile = jest.fn().mockResolvedValue(undefined);
const mockProfileState = {
  profile: {
    id: 'p-1',
    userId: 'u-1',
    roleTitle: 'Founder',
    roleTemplate: 'founder',
    tone: 'direct',
    authorityLevel: 'suggest',
    workHours: { frequency: 'daily', timezone: 'UTC' },
    brandVoice: null,
    bannedPhrases: [],
    icpDefinitions: [],
    primaryOffer: 'Free trial',
    guardrails: {
      maxSendsPerDay: 100,
      requireApprovalForSignature: true,
      requireApprovalForCampaign: true,
    },
  } as any,
  isLoading: false,
  error: null as string | null,
};

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('../../lib/stores/agent-profile', () => ({
  useAgentProfileStore: () => ({
    profile: mockProfileState.profile,
    isLoading: mockProfileState.isLoading,
    error: mockProfileState.error,
    loadProfile: mockLoadProfile,
    saveProfile: mockSaveProfile,
  }),
}));

jest.mock('../../components/ui', () => {
  const { Text: RNText, TextInput, View } = require('react-native');
  return {
    Text: ({ children, ...props }: any) => <RNText {...props}>{children}</RNText>,
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Input: ({ label, value, onChangeText }: any) => (
      <View>
        <RNText>{label}</RNText>
        <TextInput value={value} onChangeText={onChangeText} />
      </View>
    ),
    Button: ({ label, onPress }: any) => <RNText onPress={onPress}>{label}</RNText>,
    Divider: () => null,
  };
});

const AgentProfileScreen = require('../../app/agent/profile').default;

describe('AgentProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfileState.profile = {
      id: 'p-1',
      userId: 'u-1',
      roleTitle: 'Founder',
      roleTemplate: 'founder',
      tone: 'direct',
      authorityLevel: 'suggest',
      workHours: { frequency: 'daily', timezone: 'UTC' },
      brandVoice: null,
      bannedPhrases: [],
      icpDefinitions: [],
      primaryOffer: 'Free trial',
      guardrails: {
        maxSendsPerDay: 100,
        requireApprovalForSignature: true,
        requireApprovalForCampaign: true,
      },
    };
    mockProfileState.isLoading = false;
    mockProfileState.error = null;
  });

  it('renders the profile header', async () => {
    const screen = render(<AgentProfileScreen />);

    await waitFor(() => expect(screen.getByText('AGENT PROFILE')).toBeTruthy());
    expect(screen.getByText('AGENT NAME')).toBeTruthy();
  });

  it('renders a retryable route-level error state when profile loading fails', async () => {
    mockProfileState.profile = null;
    mockProfileState.error = 'Load failed';

    const screen = render(<AgentProfileScreen />);

    await waitFor(() => expect(screen.getByText('Agent profile failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry profile'));

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
  });
});
