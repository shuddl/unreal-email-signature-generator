import { create } from 'zustand';
import { supabase } from '../supabase';
import type { SignatureConfig } from '../html-generator/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AiSignatureGeneratorStore {
  generatedConfig: SignatureConfig | null;
  reasoning: string | null;
  isLoading: boolean;
  error: string | null;
  brief: string;

  setBrief: (brief: string) => void;
  generate: () => Promise<void>;
  clear: () => void;
}

// ─── Store ────────────────────────────────────────────────────────────────────
//
// Assumptions:
// - The edge function `generate-signature` is invoked via supabase.functions.invoke,
//   which automatically attaches the user's JWT as Authorization header.
// - On success the function returns { config: SignatureConfig, reasoning: string }.
// - We store the reasoning for display in the UI so users understand what was generated.
// - Callers save the config by calling useSignatureStore.getState().createSignature()
//   separately so the store stays single-responsibility.

export const useAiSignatureGeneratorStore = create<AiSignatureGeneratorStore>((set, get) => ({
  generatedConfig: null,
  reasoning: null,
  isLoading: false,
  error: null,
  brief: '',

  setBrief: (brief: string) => {
    set({ brief });
  },

  generate: async () => {
    const { brief } = get();

    if (!brief || brief.trim().length < 20) {
      set({ error: 'Please provide at least 20 characters describing your signature.' });
      return;
    }

    set({ isLoading: true, error: null, generatedConfig: null, reasoning: null });

    const { data, error } = await supabase.functions.invoke('generate-signature', {
      body: { brief: brief.trim() },
    });

    if (error) {
      console.error('[ai-signature-generator] Edge function error:', error.message);
      set({ isLoading: false, error: error.message });
      return;
    }

    if (!data || !data.config) {
      set({ isLoading: false, error: 'AI returned an unexpected response. Please try again.' });
      return;
    }

    set({
      isLoading: false,
      generatedConfig: data.config as SignatureConfig,
      reasoning: typeof data.reasoning === 'string' ? data.reasoning : null,
    });

    console.log(
      `[ai-signature-generator] Generated config: layout=${(data.config as SignatureConfig).layout} blocks=${(data.config as SignatureConfig).blocks.length}`,
    );
  },

  clear: () => {
    set({
      generatedConfig: null,
      reasoning: null,
      isLoading: false,
      error: null,
      brief: '',
    });
  },
}));
