import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue({ data: [], error: null }),
        }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/notifications', () => {
  const { create } = require('zustand');
  return {
    useNotificationStore: create(() => ({
      notifications: [
        {
          id: 'n-1',
          type: 'low_ctr',
          title: 'Low CTR Alert',
          body: 'Banner performance below threshold',
          actionUrl: '/banners',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'n-2',
          type: 'system',
          title: 'System Update',
          body: null,
          actionUrl: null,
          isRead: true,
          createdAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ],
      unreadCount: 1,
      isLoading: false,
      error: null,
      loadNotifications: jest.fn(),
      markRead: jest.fn().mockResolvedValue(undefined),
      markAllRead: jest.fn().mockResolvedValue(undefined),
      deleteNotification: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
  };
});

const NotificationsScreen = require('../../app/notifications/index').default;

describe('NotificationsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useNotificationStore } = require('../../lib/stores/notifications');
    useNotificationStore.setState({
      notifications: [
        {
          id: 'n-1',
          type: 'low_ctr',
          title: 'Low CTR Alert',
          body: 'Banner performance below threshold',
          actionUrl: '/banners',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'n-2',
          type: 'system',
          title: 'System Update',
          body: null,
          actionUrl: null,
          isRead: true,
          createdAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ],
      unreadCount: 1,
      isLoading: false,
      error: null,
    });
  });

  it('renders the header with NOTIFICATIONS title', () => {
    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('NOTIFICATIONS')).toBeTruthy();
  });

  it('renders notification items', () => {
    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('Low CTR Alert')).toBeTruthy();
    expect(getByText('System Update')).toBeTruthy();
  });

  it('shows notification body text', () => {
    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('Banner performance below threshold')).toBeTruthy();
  });

  it('shows relative time for notifications (uppercased)', () => {
    const { getByText } = render(<NotificationsScreen />);
    // formatTime returns uppercase strings: 'JUST NOW' and '1H AGO'
    expect(getByText('JUST NOW')).toBeTruthy();
    expect(getByText('1H AGO')).toBeTruthy();
  });

  it('renders CLEAR ALL action button in header', () => {
    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('CLEAR ALL')).toBeTruthy();
  });

  it('renders a loading state when notifications are fetching', () => {
    const { useNotificationStore } = require('../../lib/stores/notifications');
    useNotificationStore.setState({ notifications: [], isLoading: true, error: null });

    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('LOADING NOTIFICATIONS...')).toBeTruthy();
  });

  it('renders a retryable route-level error state when notifications fail to load', () => {
    const { useNotificationStore } = require('../../lib/stores/notifications');
    const loadNotifications = jest.fn();
    useNotificationStore.setState({
      notifications: [],
      isLoading: false,
      error: 'Load failed',
      loadNotifications,
    });

    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('Notifications failed to load')).toBeTruthy();
    fireEvent.press(getByText('RETRY NOTIFICATIONS'));

    expect(loadNotifications).toHaveBeenCalledTimes(2);
  });

  it('renders an actionable empty state when there are no notifications', () => {
    const { useNotificationStore } = require('../../lib/stores/notifications');
    useNotificationStore.setState({ notifications: [], isLoading: false, error: null });

    const { getByText } = render(<NotificationsScreen />);
    expect(getByText('No notifications right now')).toBeTruthy();
    fireEvent.press(getByText('OPEN AUTOMATIONS'));

    expect(mockPush).toHaveBeenCalledWith('/automations');
  });
});
