import { create } from 'zustand';
import { supabase } from '../supabase';
import { AgentMemory, MemoryType } from '../types/agent';

// ─── Row Type ────────────────────────────────────────────────────────────────

interface AgentMemoryRow {
  id: string;
  user_id: string;
  memory_type: string;
  key: string;
  value: unknown;
  confidence: number;
  source: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Mapper ──────────────────────────────────────────────────────────────────

function toMemory(row: AgentMemoryRow): AgentMemory {
  return {
    id: row.id,
    userId: row.user_id,
    memoryType: row.memory_type as MemoryType,
    key: row.key,
    value: row.value,
    confidence: row.confidence,
    source: row.source,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── Store Interface ──────────────────────────────────────────────────────────

interface AgentMemoryStore {
  memories: AgentMemory[];
  isLoading: boolean;
  error: string | null;

  loadMemories: (type?: MemoryType) => Promise<void>;
  getMemory: (type: MemoryType, key: string) => AgentMemory | null;
  setMemory: (
    type: MemoryType,
    key: string,
    value: unknown,
    confidence?: number,
  ) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  clearExpired: () => Promise<void>;
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAgentMemoryStore = create<AgentMemoryStore>((set, get) => ({
  memories: [],
  isLoading: false,
  error: null,

  loadMemories: async (type?: MemoryType) => {
    set({ isLoading: true, error: null });

    let query = (supabase.from as any)('agent_memory')
      .select('*')
      .order('updated_at', { ascending: false });

    if (type) {
      query = query.eq('memory_type', type);
    }

    const { data, error } = await query;

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ memories: (data ?? []).map(toMemory), isLoading: false });
  },

  getMemory: (type: MemoryType, key: string): AgentMemory | null => {
    return (
      get().memories.find((m) => m.memoryType === type && m.key === key) ?? null
    );
  },

  setMemory: async (
    type: MemoryType,
    key: string,
    value: unknown,
    confidence = 0.8,
  ) => {
    set({ error: null });

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      set({ error: 'Not authenticated' });
      return;
    }

    const now = new Date().toISOString();
    const row = {
      user_id: userData.user.id,
      memory_type: type,
      key,
      value,
      confidence,
      source: 'agent',
      updated_at: now,
    };

    const { data, error } = await (supabase.from as any)('agent_memory')
      .upsert(row, { onConflict: 'user_id,memory_type,key' })
      .select()
      .single();

    if (error) {
      set({ error: error.message });
      return;
    }

    if (data) {
      const memory = toMemory(data);
      set((state) => {
        const existing = state.memories.findIndex(
          (m) => m.memoryType === type && m.key === key,
        );
        if (existing >= 0) {
          const updated = [...state.memories];
          updated[existing] = memory;
          return { memories: updated };
        }
        return { memories: [memory, ...state.memories] };
      });
    }
  },

  deleteMemory: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('agent_memory')
      .delete()
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      memories: state.memories.filter((m) => m.id !== id),
    }));
  },

  clearExpired: async () => {
    set({ error: null });

    const now = new Date().toISOString();

    const { error } = await (supabase.from as any)('agent_memory')
      .delete()
      .lt('expires_at', now)
      .not('expires_at', 'is', null);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      memories: state.memories.filter(
        (m) => !m.expiresAt || m.expiresAt > now,
      ),
    }));
  },
}));
