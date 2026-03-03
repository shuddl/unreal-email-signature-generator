import { create } from 'zustand';
import { supabase } from '../supabase';
import type {
  AutomationRuleRecord,
  AutomationRuleType,
  AutomationRuleConfig,
  CreateAutomationRuleInput,
} from '../types/automation';
import { AUTOMATION_RULES } from '../types/automation';

// ─── Types ──────────────────────────────────────────────────────────────────

interface AutomationRuleRow {
  id: string;
  rule_type: string;
  config: Record<string, unknown>;
  is_active: boolean;
  last_triggered_at: string | null;
  created_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: AutomationRuleRow): AutomationRuleRecord {
  return {
    id: row.id,
    ruleType: row.rule_type as AutomationRuleType,
    config: row.config as AutomationRuleConfig,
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

    const { data, error } = await (supabase.from as any)('automation_rules')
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

    const defaultCfg = AUTOMATION_RULES.find((r) => r.type === input.ruleType)?.defaultConfig ?? {};
    const config = { ...defaultCfg, ...input.config };

    const { data, error } = await (supabase.from as any)('automation_rules')
      .insert({
        rule_type: input.ruleType,
        config,
        is_active: true,
      })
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

    const { error } = await (supabase.from as any)('automation_rules')
      .update({ is_active: isActive })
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

    const { error } = await (supabase.from as any)('automation_rules').delete().eq('id', id);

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
