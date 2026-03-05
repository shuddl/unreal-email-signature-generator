import React from 'react';
import { render } from '@testing-library/react-native';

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
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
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

import NotificationsScreen from '../../app/notifications/index';

describe('NotificationsScreen', () => {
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
});
