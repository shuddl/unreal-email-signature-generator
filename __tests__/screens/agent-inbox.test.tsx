import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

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
          description: 'Try a new hook for outbound',
          status: 'pending',
          priority: 1,
          payload: { description: 'Try a new hook for outbound' },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 't-2',
          userId: 'u-1',
          type: 'brief',
          title: 'Daily brief',
          description: null,
          status: 'completed',
          priority: 2,
          payload: {},
          createdAt: new Date(Date.now() - 86400000).toISOString(),
          updatedAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
      pendingCount: 1,
      isLoading: false,
      error: null,
      loadTasks: jest.fn(),
      approveTask: jest.fn().mockResolvedValue(undefined),
      rejectTask: jest.fn().mockResolvedValue(undefined),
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
  const { Text: RNText, View } = require('react-native');
  return {
    Text: ({ children }: any) => <RNText>{children}</RNText>,
    Button: ({ label, onPress }: any) => <RNText onPress={onPress}>{label}</RNText>,
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Card: ({ children, ...props }: any) => <View {...props}>{children}</View>,
    Divider: () => null,
    EmptyState: ({ message }: any) => <RNText>{message}</RNText>,
  };
});

import AgentInboxScreen from '../../app/agent/inbox';

describe('AgentInboxScreen', () => {
  it('renders without crashing', () => {
    const { toJSON } = render(<AgentInboxScreen />);
    expect(toJSON()).toBeTruthy();
  });

  it('renders INBOX header', () => {
    const { getByText } = render(<AgentInboxScreen />);
    expect(getByText('INBOX')).toBeTruthy();
  });

  it('renders pending task description', () => {
    const { getByText } = render(<AgentInboxScreen />);
    expect(getByText('Try a new hook for outbound')).toBeTruthy();
  });

  it('shows approve/reject buttons for pending tasks', () => {
    const { getByText } = render(<AgentInboxScreen />);
    expect(getByText('APPROVE')).toBeTruthy();
    expect(getByText('REJECT')).toBeTruthy();
  });
});
