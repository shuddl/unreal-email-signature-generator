import { create } from 'zustand';
import { supabase } from '../supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export type AgentTaskType =
  | 'signature_update'
  | 'campaign_draft'
  | 'brief'
  | 'experiment'
  | 'recommendation';

export type AgentTaskStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'in_progress';

export interface AgentTask {
  id: string;
  userId: string;
  type: AgentTaskType;
  title: string;
  description: string | null;
  status: AgentTaskStatus;
  priority: number;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

interface AgentTaskRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  description: string | null;
  status: string;
  priority: number;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface AgentTasksStore {
  tasks: AgentTask[];
  pendingCount: number;
  isLoading: boolean;
  error: string | null;
  loadTasks: () => Promise<void>;
  approveTask: (id: string) => Promise<void>;
  rejectTask: (id: string) => Promise<void>;
  createTask: (input: Pick<AgentTask, 'type' | 'title' | 'description' | 'priority' | 'payload'>) => Promise<void>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toTask(row: AgentTaskRow): AgentTask {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as AgentTaskType,
    title: row.title,
    description: row.description,
    status: row.status as AgentTaskStatus,
    priority: row.priority,
    payload: row.payload ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAgentTasksStore = create<AgentTasksStore>((set, get) => ({
  tasks: [],
  pendingCount: 0,
  isLoading: false,
  error: null,

  loadTasks: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('agent_tasks')
      .select('*')
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    const tasks = (data ?? []).map(toTask);
    set({
      tasks,
      pendingCount: tasks.filter((t: AgentTask) => t.status === 'pending').length,
      isLoading: false,
    });
  },

  approveTask: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('agent_tasks')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => {
      const updated = state.tasks.map((t) =>
        t.id === id ? { ...t, status: 'approved' as AgentTaskStatus } : t
      );
      return {
        tasks: updated,
        pendingCount: updated.filter((t) => t.status === 'pending').length,
      };
    });
  },

  rejectTask: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('agent_tasks')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => {
      const updated = state.tasks.map((t) =>
        t.id === id ? { ...t, status: 'rejected' as AgentTaskStatus } : t
      );
      return {
        tasks: updated,
        pendingCount: updated.filter((t) => t.status === 'pending').length,
      };
    });
  },

  createTask: async (input) => {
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
      description: input.description ?? null,
      status: 'pending',
      priority: input.priority ?? 5,
      payload: input.payload ?? {},
    };

    const { data, error } = await (supabase.from as any)('agent_tasks')
      .insert(row)
      .select()
      .single();

    if (error) {
      set({ error: error.message });
      return;
    }

    if (data) {
      const task = toTask(data);
      set((state) => ({
        tasks: [task, ...state.tasks],
        pendingCount: state.pendingCount + 1,
      }));
    }
  },
}));
