import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockLoadProfile = jest.fn();
const mockLoadTasks = jest.fn();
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
const mockTasksState = {
  tasks: [
    {
      id: 't-1',
      userId: 'u-1',
      type: 'signature_update',
      title: 'Update signature CTA',
      description: null,
      status: 'pending',
      priority: 1,
      payload: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  pendingCount: 1,
  isLoading: false,
  error: null as string | null,
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

jest.mock('../../lib/stores/agent-profile', () => {
  const useAgentProfileStore = jest.fn(() => ({
    profile: mockProfileState.profile,
    isLoading: mockProfileState.isLoading,
    error: mockProfileState.error,
    loadProfile: mockLoadProfile,
  }));
  return {
    useAgentProfileStore,
  };
});

jest.mock('../../lib/stores/agent-tasks', () => {
  const useAgentTasksStore = jest.fn(() => ({
    tasks: mockTasksState.tasks,
    pendingCount: mockTasksState.pendingCount,
    isLoading: mockTasksState.isLoading,
    error: mockTasksState.error,
    loadTasks: mockLoadTasks,
  }));
  return {
    useAgentTasksStore,
  };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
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
    Button: ({ label, onPress }: any) => <RNText onPress={onPress}>{label}</RNText>,
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Card: ({ children }: any) => <View>{children}</View>,
    Stat: ({ value, label }: any) => (
      <RNText>{`${value} ${label}`}</RNText>
    ),
    Divider: () => null,
    ListItem: ({ title, onPress }: any) => (
      <RNText onPress={onPress}>{title}</RNText>
    ),
  };
});

const AgentDashboardScreen = require('../../app/agent/dashboard').default;

describe('AgentDashboardScreen', () => {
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
    mockTasksState.tasks = [
      {
        id: 't-1',
        userId: 'u-1',
        type: 'signature_update',
        title: 'Update signature CTA',
        description: null,
        status: 'pending',
        priority: 1,
        payload: {},
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
    mockTasksState.pendingCount = 1;
    mockTasksState.isLoading = false;
    mockTasksState.error = null;
  });

  it('renders without crashing', () => {
    const { toJSON } = render(<AgentDashboardScreen />);
    expect(toJSON()).toBeTruthy();
  });

  it('renders AGENT header', () => {
    const { getByText } = render(<AgentDashboardScreen />);
    expect(getByText('AGENT')).toBeTruthy();
  });

  it('shows pending count stat', () => {
    const { getByText } = render(<AgentDashboardScreen />);
    expect(getByText('1 PENDING')).toBeTruthy();
  });

  it('renders navigation items', () => {
    const { getByText } = render(<AgentDashboardScreen />);
    expect(getByText('INBOX')).toBeTruthy();
    expect(getByText('DAILY BRIEF')).toBeTruthy();
  });

  it('renders a retryable route-level error state when dashboard data fails to load', async () => {
    mockProfileState.profile = null;
    mockProfileState.error = 'Load failed';
    mockTasksState.tasks = [];
    mockTasksState.pendingCount = 0;
    mockTasksState.error = 'Load failed';

    const screen = render(<AgentDashboardScreen />);

    await waitFor(() => expect(screen.getByText('Agent dashboard failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry dashboard'));

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
    expect(mockLoadTasks).toHaveBeenCalledTimes(2);
  });
});
