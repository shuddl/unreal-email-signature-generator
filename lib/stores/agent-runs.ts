import { create } from 'zustand';
import { supabase } from '../supabase';
import { AgentRun } from '../types/agent';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgentRunRow {
  id: string;
  user_id: string;
  start_time: string;
  end_time: string | null;
  status: string;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  error: string | null;
}

interface AgentRunsStore {
  runs: AgentRun[];
  isLoading: boolean;
  error: string | null;
  loadRuns: () => Promise<void>;
  createRun: (input: Pick<AgentRun, 'input'>) => Promise<string | null>;
  updateRun: (id: string, updates: Partial<Pick<AgentRun, 'status' | 'output' | 'error'>>) => Promise<void>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toRun(row: AgentRunRow): AgentRun {
  return {
    id: row.id,
    userId: row.user_id,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status as AgentRun['status'],
    input: row.input,
    output: row.output,
    error: row.error,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAgentRunsStore = create<AgentRunsStore>((set, get) => ({
  runs: [],
  isLoading: false,
  error: null,

  loadRuns: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('agent_runs')
      .select('*')
      .order('start_time', { ascending: false })
      .limit(100);

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      runs: (data ?? []).map(toRun),
      isLoading: false,
    });
  },

  createRun: async (input) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      return null;
    }

    const row = {
      user_id: userData.user.id,
      start_time: new Date().toISOString(),
      status: 'running',
      input: input.input ?? {},
    };

    const { data, error } = await (supabase.from as any)('agent_runs')
      .insert(row)
      .select()
      .single();

    if (error) {
      set({ error: error.message });
      return null;
    }

    if (data) {
      const run = toRun(data);
      set((state) => ({
        runs: [run, ...state.runs],
      }));
      return run.id;
    }
    return null;
  },

  updateRun: async (id, updates) => {
    const row = {
      status: updates.status,
      output: updates.output,
      error: updates.error,
      end_time: new Date().toISOString(),
    };

    const { error } = await (supabase.from as any)('agent_runs')
      .update(row)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      runs: state.runs.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  },
}));
