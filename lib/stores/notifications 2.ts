import { create } from 'zustand';
import { supabase } from '../supabase';
import type {
  NotificationRecord,
  NotificationType,
  CreateNotificationInput,
} from '../types/notification';

// ─── Types ──────────────────────────────────────────────────────────────────

interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: NotificationRow): NotificationRecord {
  return {
    id: row.id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    actionUrl: row.action_url,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface NotificationStore {
  notifications: NotificationRecord[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;

  loadNotifications: () => Promise<void>;
  createNotification: (input: CreateNotificationInput) => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  notifications: [],
  unreadCount: 0,
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadNotifications: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('notifications')
      .select()
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    const records = (data ?? []).map(toRecord);
    set({
      notifications: records,
      unreadCount: records.filter((n: NotificationRecord) => !n.isRead).length,
      isLoading: false,
    });
  },

  createNotification: async (input: CreateNotificationInput) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      return;
    }

    const row = {
      user_id: userData.user.id,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      action_url: input.actionUrl ?? null,
      metadata: input.metadata ?? {},
      is_read: false,
    };

    const { data, error } = await (supabase.from as any)('notifications')
      .insert(row)
      .select()
      .single();

    if (error) {
      set({ error: error.message });
      return;
    }

    if (data) {
      const record = toRecord(data);
      set((state) => ({
        notifications: [record, ...state.notifications],
        unreadCount: state.unreadCount + 1,
      }));
    }
  },

  markRead: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('notifications')
      .update({ is_read: true })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => {
      const updated = state.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      return {
        notifications: updated,
        unreadCount: updated.filter((n) => !n.isRead).length,
      };
    });
  },

  markAllRead: async () => {
    set({ error: null });

    const unreadIds = get()
      .notifications.filter((n) => !n.isRead)
      .map((n) => n.id);

    if (unreadIds.length === 0) return;

    const { error } = await (supabase.from as any)('notifications')
      .update({ is_read: true })
      .in('id', unreadIds);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));
  },

  deleteNotification: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('notifications').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => {
      const filtered = state.notifications.filter((n) => n.id !== id);
      return {
        notifications: filtered,
        unreadCount: filtered.filter((n) => !n.isRead).length,
      };
    });
  },
}));
