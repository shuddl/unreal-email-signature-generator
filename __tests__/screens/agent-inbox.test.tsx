import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockLoadTasks = jest.fn();
const mockApproveTask = jest.fn().mockResolvedValue(undefined);
const mockRejectTask = jest.fn().mockResolvedValue(undefined);
const mockPush = jest.fn();
const mockTasksState = {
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
  ] as any[],
  pendingCount: 1,
  isLoading: false,
  error: null as string | null,
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

jest.mock('../../lib/stores/agent-tasks', () => {
  const useAgentTasksStore = jest.fn(() => ({
    tasks: mockTasksState.tasks,
    pendingCount: mockTasksState.pendingCount,
    isLoading: mockTasksState.isLoading,
    error: mockTasksState.error,
    loadTasks: mockLoadTasks,
    approveTask: mockApproveTask,
    rejectTask: mockRejectTask,
  }));
  return {
    useAgentTasksStore,
  };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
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

const AgentInboxScreen = require('../../app/agent/inbox').default;

describe('AgentInboxScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTasksState.tasks = [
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
    ];
    mockTasksState.pendingCount = 1;
    mockTasksState.isLoading = false;
    mockTasksState.error = null;
  });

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

  it('renders an actionable empty state when inbox is clear', async () => {
    mockTasksState.tasks = [];
    mockTasksState.pendingCount = 0;

    const screen = render(<AgentInboxScreen />);

    await waitFor(() => expect(screen.getByText('Inbox is clear')).toBeTruthy());
    fireEvent.press(screen.getByText('Open dashboard'));

    expect(mockPush).toHaveBeenCalledWith('/agent/dashboard');
  });

  it('renders a retryable route-level error state when inbox loading fails', async () => {
    mockTasksState.tasks = [];
    mockTasksState.pendingCount = 0;
    mockTasksState.error = 'Load failed';

    const screen = render(<AgentInboxScreen />);

    await waitFor(() => expect(screen.getByText('Inbox failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry inbox'));

    expect(mockLoadTasks).toHaveBeenCalledTimes(2);
  });
});
