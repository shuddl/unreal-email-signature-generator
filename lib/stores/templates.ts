import { create } from 'zustand';
import { supabase } from '../supabase';
import { useSignatureStore } from './signatures';
import { usePlanStore } from './plan';
import type { Template, TemplateCategory } from '../types/template';
import type { SignatureConfig } from '../html-generator/types';

// ─── DB Row Type ───────────────────────────────────────────────────────────

interface TemplateRow {
  id: string;
  name: string;
  category: string;
  industry: string | null;
  config: unknown;
  preview_url: string | null;
  is_premium: boolean;
  sort_order: number;
  created_at: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function toTemplate(row: TemplateRow): Template {
  return {
    id: row.id,
    name: row.name,
    category: row.category as TemplateCategory,
    industry: row.industry,
    config: row.config as SignatureConfig,
    previewUrl: row.preview_url,
    isPremium: row.is_premium,
    sortOrder: row.sort_order,
  };
}

// ─── Store ─────────────────────────────────────────────────────────────────

interface TemplateStore {
  templates: Template[];
  isLoading: boolean;
  error: string | null;
  selectedCategory: TemplateCategory | null;

  loadTemplates: () => Promise<void>;
  filteredTemplates: () => Template[];
  setCategory: (category: TemplateCategory | null) => void;
  applyTemplate: (templateId: string) => Promise<string>;
}

export const useTemplateStore = create<TemplateStore>((set, get) => ({
  templates: [],
  isLoading: false,
  error: null,
  selectedCategory: null,

  loadTemplates: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('templates')
      .select()
      .order('sort_order', { ascending: true });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      templates: (data ?? []).map(toTemplate),
      isLoading: false,
    });
  },

  filteredTemplates: () => {
    const { templates, selectedCategory } = get();
    if (!selectedCategory) return templates;
    return templates.filter((t) => t.category === selectedCategory);
  },

  setCategory: (category) => set({ selectedCategory: category }),

  applyTemplate: async (templateId: string) => {
    const { templates } = get();
    const template = templates.find((t) => t.id === templateId);
    if (!template) throw new Error('Template not found');

    if (template.isPremium && !usePlanStore.getState().canAccessPremium()) {
      throw new Error('Premium template requires an upgraded plan');
    }

    const config: SignatureConfig = JSON.parse(JSON.stringify(template.config));
    const sigStore = useSignatureStore.getState();
    const id = await sigStore.createSignature(`${template.name} Signature`);
    await sigStore.updateSignature(id, config);
    return id;
  },
}));
