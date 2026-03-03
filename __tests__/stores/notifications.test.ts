import { useNotificationStore } from '../../lib/stores/notifications';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

const mockFrom = supabase.from as jest.Mock;

beforeEach(() => {
  useNotificationStore.setState({
    notifications: [],
    unreadCount: 0,
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
});

const sampleRow = {
  id: 'n-1',
  type: 'low_ctr',
  title: 'Low CTR Alert',
  body: 'Banner performance below threshold',
  action_url: '/banners',
  is_read: false,
  created_at: '2026-03-01T00:00:00Z',
};

describe('NotificationStore', () => {
  describe('loadNotifications', () => {
    it('fetches notifications, maps to records, computes unread count', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue({ data: [sampleRow], error: null }),
          }),
        }),
      });

      await useNotificationStore.getState().loadNotifications();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('n-1');
      expect(state.notifications[0].type).toBe('low_ctr');
      expect(state.notifications[0].isRead).toBe(false);
      expect(state.unreadCount).toBe(1);
      expect(state.isLoading).toBe(false);
    });

    it('sets error on failure', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockReturnValue({
            limit: jest.fn().mockResolvedValue({ data: null, error: { message: 'Load error' } }),
          }),
        }),
      });

      await useNotificationStore.getState().loadNotifications();

      expect(useNotificationStore.getState().error).toBe('Load error');
    });
  });

  describe('markRead', () => {
    it('marks notification as read and decrements unread count', async () => {
      useNotificationStore.setState({
        notifications: [
          {
            id: 'n-1',
            type: 'low_ctr',
            title: 'Alert',
            body: null,
            actionUrl: null,
            isRead: false,
            createdAt: '2026-03-01T00:00:00Z',
          },
        ],
        unreadCount: 1,
      });

      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useNotificationStore.getState().markRead('n-1');

      const state = useNotificationStore.getState();
      expect(state.notifications[0].isRead).toBe(true);
      expect(state.unreadCount).toBe(0);
    });
  });

  describe('markAllRead', () => {
    it('marks all notifications as read', async () => {
      useNotificationStore.setState({
        notifications: [
          {
            id: 'n-1',
            type: 'low_ctr',
            title: 'A',
            body: null,
            actionUrl: null,
            isRead: false,
            createdAt: '2026-03-01T00:00:00Z',
          },
          {
            id: 'n-2',
            type: 'system',
            title: 'B',
            body: null,
            actionUrl: null,
            isRead: false,
            createdAt: '2026-03-01T00:00:00Z',
          },
        ],
        unreadCount: 2,
      });

      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          in: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useNotificationStore.getState().markAllRead();

      const state = useNotificationStore.getState();
      expect(state.notifications.every((n) => n.isRead)).toBe(true);
      expect(state.unreadCount).toBe(0);
    });

    it('skips when no unread notifications', async () => {
      useNotificationStore.setState({
        notifications: [
          {
            id: 'n-1',
            type: 'system',
            title: 'Read',
            body: null,
            actionUrl: null,
            isRead: true,
            createdAt: '2026-03-01T00:00:00Z',
          },
        ],
        unreadCount: 0,
      });

      await useNotificationStore.getState().markAllRead();

      expect(mockFrom).not.toHaveBeenCalled();
    });
  });

  describe('deleteNotification', () => {
    it('removes notification and recalculates unread count', async () => {
      useNotificationStore.setState({
        notifications: [
          {
            id: 'n-1',
            type: 'low_ctr',
            title: 'Alert',
            body: null,
            actionUrl: null,
            isRead: false,
            createdAt: '2026-03-01T00:00:00Z',
          },
          {
            id: 'n-2',
            type: 'system',
            title: 'Info',
            body: null,
            actionUrl: null,
            isRead: true,
            createdAt: '2026-03-01T00:00:00Z',
          },
        ],
        unreadCount: 1,
      });

      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useNotificationStore.getState().deleteNotification('n-1');

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('n-2');
      expect(state.unreadCount).toBe(0);
    });
  });
});
