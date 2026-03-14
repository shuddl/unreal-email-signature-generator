import { create } from 'zustand';
import { supabase } from '../supabase';
import { AgentRun } from '../types/agent';
import type { Database, Json } from '../types/database';

// ─── Types ───────────────────────────────────────────────────────────────────

type AgentRunRow = Database['public']['Tables']['agent_runs']['Row'];
type AgentRunInsert = Database['public']['Tables']['agent_runs']['Insert'];
type AgentRunUpdate = Database['public']['Tables']['agent_runs']['Update'];

interface AgentRunsStore {
  runs: AgentRun[];
  isLoading: boolean;
  error: string | null;
  loadRuns: () => Promise<void>;
  createRun: (input: Pick<AgentRun, 'input'>) => Promise<string | null>;
  updateRun: (id: string, updates: Partial<Pick<AgentRun, 'status' | 'output' | 'error'>>) => Promise<void>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function asRecord(value: Json | null | undefined): Record<string, unknown> | null {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as unknown as Record<string, unknown>;
  }
  return null;
}

function toRun(row: AgentRunRow): AgentRun {
  const startTime = row.start_time ?? row.started_at;
  const endTime = row.end_time ?? row.completed_at;

  const derivedStatus: AgentRun['status'] =
    row.error ? 'failed' : endTime ? 'completed' : 'running';

  return {
    id: row.id,
    userId: row.user_id,
    startTime: startTime ?? new Date(0).toISOString(),
    endTime: endTime ?? null,
    status: (row.status as AgentRun['status'] | null) ?? derivedStatus,
    input: asRecord(row.input),
    output: asRecord(row.output),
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

    const { data, error } = await supabase
      .from('agent_runs')
      .select()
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

    const row: AgentRunInsert = {
      user_id: userData.user.id,
      start_time: new Date().toISOString(),
      status: 'running',
      input: (input.input ?? {}) as unknown as Json,
    };

    const { data, error } = await supabase
      .from('agent_runs')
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
    const row: AgentRunUpdate = {
      status: updates.status,
      output: (updates.output ?? null) as unknown as Json,
      error: updates.error,
      end_time: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('agent_runs')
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
