import { create } from 'zustand';
import { supabase } from '../supabase';
import type {
  IntegrationRecord,
  IntegrationProvider,
  IntegrationStatus,
  IntegrationConfig,
  CreateIntegrationInput,
} from '../types/integration';

// ─── Row Types ──────────────────────────────────────────────────────────────

interface IntegrationRow {
  id: string;
  provider: string;
  status: string;
  config: Record<string, unknown>;
  last_sync_at: string | null;
  error_message: string | null;
  created_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: IntegrationRow): IntegrationRecord {
  return {
    id: row.id,
    provider: row.provider as IntegrationProvider,
    status: row.status as IntegrationStatus,
    config: row.config as unknown as IntegrationConfig,
    lastSyncAt: row.last_sync_at,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface IntegrationStore {
  integrations: IntegrationRecord[];
  isLoading: boolean;
  error: string | null;

  loadIntegrations: () => Promise<void>;
  addIntegration: (input: CreateIntegrationInput) => Promise<string>;
  updateConfig: (id: string, config: IntegrationConfig) => Promise<void>;
  toggleIntegration: (id: string, status: IntegrationStatus) => Promise<void>;
  removeIntegration: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<boolean>;
}

export const useIntegrationStore = create<IntegrationStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  integrations: [],
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadIntegrations: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await (supabase.from as any)('integrations')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      integrations: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  addIntegration: async (input: CreateIntegrationInput) => {
    set({ error: null });

    const { data, error } = await (supabase.from as any)('integrations')
      .insert({
        provider: input.provider,
        config: input.config,
        status: 'active',
      })
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to add integration';
      set({ error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({ integrations: [record, ...state.integrations] }));
    return record.id;
  },

  updateConfig: async (id: string, config: IntegrationConfig) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('integrations').update({ config }).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.map((i) => (i.id === id ? { ...i, config } : i)),
    }));
  },

  toggleIntegration: async (id: string, status: IntegrationStatus) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('integrations').update({ status }).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.map((i) => (i.id === id ? { ...i, status } : i)),
    }));
  },

  removeIntegration: async (id: string) => {
    set({ error: null });

    const { error } = await (supabase.from as any)('integrations').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      integrations: state.integrations.filter((i) => i.id !== id),
    }));
  },

  testConnection: async (id: string) => {
    set({ error: null });

    const { data, error } = await supabase.functions.invoke('test-integration', {
      body: { integrationId: id },
    });

    if (error) {
      set({ error: error.message });
      return false;
    }

    if (data?.success) {
      set((state) => ({
        integrations: state.integrations.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'active' as const,
                errorMessage: null,
                lastSyncAt: new Date().toISOString(),
              }
            : i
        ),
      }));
      return true;
    }

    set((state) => ({
      integrations: state.integrations.map((i) =>
        i.id === id
          ? {
              ...i,
              status: 'error' as const,
              errorMessage: data?.error ?? 'Connection test failed',
            }
          : i
      ),
    }));
    return false;
  },
}));
