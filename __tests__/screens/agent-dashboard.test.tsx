import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

jest.mock('../../lib/stores/agent-profile', () => {
  const { create } = require('zustand');
  return {
    useAgentProfileStore: create(() => ({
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
      },
      isLoading: false,
      error: null,
      loadProfile: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/agent-tasks', () => {
  const { create } = require('zustand');
  return {
    useAgentTasksStore: create(() => ({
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
      error: null,
      loadTasks: jest.fn(),
    })),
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
  const { Text: RNText, View, TouchableOpacity } = require('react-native');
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

import AgentDashboardScreen from '../../app/agent/dashboard';

describe('AgentDashboardScreen', () => {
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
});
