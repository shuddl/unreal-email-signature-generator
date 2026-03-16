import { create } from 'zustand';
import { supabase } from '../supabase';
import type { Database, Json } from '../types/database';
import type {
  AutomationRuleRecord,
  AutomationRuleType,
  AutomationRuleConfig,
  CreateAutomationRuleInput,
} from '../types/automation';
import { AUTOMATION_RULES } from '../types/automation';

// ─── Types ──────────────────────────────────────────────────────────────────

type AutomationRuleRow = Database['public']['Tables']['automation_rules']['Row'];
type AutomationRuleInsert = Database['public']['Tables']['automation_rules']['Insert'];
type AutomationRuleUpdate = Database['public']['Tables']['automation_rules']['Update'];

// ─── Helpers ────────────────────────────────────────────────────────────────

function asRuleConfig(value: Json): AutomationRuleConfig {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as unknown as AutomationRuleConfig;
  }
  return {} as AutomationRuleConfig;
}

function toRecord(row: AutomationRuleRow): AutomationRuleRecord {
  return {
    id: row.id,
    ruleType: row.rule_type as AutomationRuleType,
    config: asRuleConfig(row.config),
    isActive: row.is_active,
    lastTriggeredAt: row.last_triggered_at,
    createdAt: row.created_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface AutomationStore {
  rules: AutomationRuleRecord[];
  isLoading: boolean;
  error: string | null;

  loadRules: () => Promise<void>;
  createRule: (input: CreateAutomationRuleInput) => Promise<string>;
  toggleRule: (id: string, isActive: boolean) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  evaluateRules: () => Promise<void>;
}

export const useAutomationStore = create<AutomationStore>((set) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  rules: [],
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadRules: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('automation_rules')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      rules: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  createRule: async (input: CreateAutomationRuleInput) => {
    set({ error: null });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      const msg = authError?.message ?? 'Not authenticated';
      set({ error: msg });
      throw new Error(msg);
    }

    const defaultCfg = AUTOMATION_RULES.find((r) => r.type === input.ruleType)?.defaultConfig ?? {};
    const config = { ...defaultCfg, ...input.config };

    const row: AutomationRuleInsert = {
        user_id: user.id,
        rule_type: input.ruleType,
        config: config as unknown as Json,
        is_active: true,
      };

    const { data, error } = await supabase
      .from('automation_rules')
      .insert(row)
      .select()
      .single();

    if (error || !data) {
      const msg = error?.message ?? 'Failed to create rule';
      set({ error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({ rules: [record, ...state.rules] }));
    return record.id;
  },

  toggleRule: async (id: string, isActive: boolean) => {
    set({ error: null });

    const updates: AutomationRuleUpdate = { is_active: isActive };
    const { error } = await supabase
      .from('automation_rules')
      .update(updates)
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      rules: state.rules.map((r) => (r.id === id ? { ...r, isActive } : r)),
    }));
  },

  deleteRule: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('automation_rules').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({ rules: state.rules.filter((r) => r.id !== id) }));
  },

  evaluateRules: async () => {
    set({ error: null });

    const { error } = await supabase.functions.invoke('evaluate-automations');

    if (error) {
      set({ error: error.message });
    }
  },
}));
