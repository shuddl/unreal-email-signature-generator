import { create } from 'zustand';
import { supabase } from '../supabase';
import { AgentTask, AgentTaskStatus, AgentTaskType } from '../types/agent';
import type { Database, Json } from '../types/database';
import { executeApprovedTask } from '../agent/approval-engine';
import { useAgentProfileStore } from './agent-profile';
export type { AgentTask, AgentTaskStatus, AgentTaskType };

// ─── Types ───────────────────────────────────────────────────────────────────

type AgentTaskRow = Database['public']['Tables']['agent_tasks']['Row'];
type AgentTaskInsert = Database['public']['Tables']['agent_tasks']['Insert'];
type AgentTaskUpdate = Database['public']['Tables']['agent_tasks']['Update'];

interface AgentTasksStore {
  tasks: AgentTask[];
  pendingCount: number;
  isLoading: boolean;
  error: string | null;
  loadTasks: () => Promise<void>;
  approveTask: (id: string) => Promise<void>;
  rejectTask: (id: string) => Promise<void>;
  createTask: (
    input: Pick<AgentTask, 'type' | 'title' | 'description' | 'priority' | 'payload'>
  ) => Promise<void>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toTask(row: AgentTaskRow): AgentTask {
  const payload =
    row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ? (row.payload as unknown as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as AgentTaskType,
    title: row.title,
    description: row.description,
    status: row.status as AgentTaskStatus,
    priority: row.priority,
    payload,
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

    const { data, error } = await supabase
      .from('agent_tasks')
      .select()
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

    const updates: AgentTaskUpdate = { status: 'approved', updated_at: new Date().toISOString() };
    const { error } = await supabase
      .from('agent_tasks')
      .update(updates)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    const updated = get().tasks.map((t) =>
      t.id === id ? { ...t, status: 'approved' as AgentTaskStatus } : t
    );
    set({
      tasks: updated,
      pendingCount: updated.filter((t) => t.status === 'pending').length,
    });

    // Fire-and-forget: execute the approved task via approval engine
    const task = updated.find((t) => t.id === id);
    const profile = useAgentProfileStore.getState().profile;
    if (task) {
      executeApprovedTask(task, profile).catch(() => {});
    }
  },

  rejectTask: async (id: string) => {
    set({ error: null });

    const updates: AgentTaskUpdate = { status: 'rejected', updated_at: new Date().toISOString() };
    const { error } = await supabase
      .from('agent_tasks')
      .update(updates)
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
      payload: (input.payload ?? {}) as unknown as Json,
    };

    const insertRow: AgentTaskInsert = row;

    const { data, error } = await supabase
      .from('agent_tasks')
      .insert(insertRow)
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
