import { create } from 'zustand';
import { supabase } from '../supabase';
import type { Database, Json } from '../types/database';
import type {
  NotificationRecord,
  NotificationType,
  CreateNotificationInput,
} from '../types/notification';

// ─── Types ──────────────────────────────────────────────────────────────────

type NotificationRow = Database['public']['Tables']['notifications']['Row'];
type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];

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

    const { data, error } = await supabase
      .from('notifications')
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

    const row: NotificationInsert = {
      user_id: userData.user.id,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      action_url: input.actionUrl ?? null,
      metadata: (input.metadata ?? {}) as unknown as Json,
      is_read: false,
    };

    const { data, error } = await supabase
      .from('notifications')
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

    const updates: NotificationUpdate = { is_read: true };
    const { error } = await supabase
      .from('notifications')
      .update(updates)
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

    const updates: NotificationUpdate = { is_read: true };
    const { error } = await supabase
      .from('notifications')
      .update(updates)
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

    const { error } = await supabase.from('notifications').delete().eq('id', id);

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
