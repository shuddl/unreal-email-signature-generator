import { create } from 'zustand';
import { supabase } from '../supabase';
import type { Json } from '../types/database';
import type { DynamicBlockRecord, DynamicBlockType } from '../types/dynamic-block';

// ─── Types ──────────────────────────────────────────────────────────────────

interface DynamicBlockRow {
  id: string;
  user_id: string;
  signature_id: string | null;
  block_type: string;
  config: Record<string, unknown>;
  cache_ttl: number;
  created_at: string;
  updated_at: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: DynamicBlockRow): DynamicBlockRecord {
  return {
    id: row.id,
    userId: row.user_id,
    signatureId: row.signature_id,
    blockType: row.block_type as DynamicBlockType,
    config: row.config,
    cacheTtl: row.cache_ttl,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

interface DynamicBlockState {
  blocks: DynamicBlockRecord[];
  isLoading: boolean;
  error: string | null;

  loadBlocks: () => Promise<void>;
  createBlock: (
    blockType: DynamicBlockType,
    config: Record<string, unknown>,
    signatureId?: string
  ) => Promise<string | null>;
  updateBlock: (id: string, config: Record<string, unknown>) => Promise<void>;
  deleteBlock: (id: string) => Promise<void>;
  assignToSignature: (blockId: string, signatureId: string | null) => Promise<void>;
}

export const useDynamicBlockStore = create<DynamicBlockState>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  blocks: [],
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadBlocks: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('dynamic_blocks')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      blocks: (data as DynamicBlockRow[]).map(toRecord),
      isLoading: false,
    });
  },

  createBlock: async (blockType, config, signatureId) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase.functions.invoke('create-dynamic-block', {
      body: { blockType, config, signatureId },
    });

    if (error) {
      set({ isLoading: false, error: error.message });
      return null;
    }

    const record = toRecord(data as DynamicBlockRow);
    set((state) => ({
      blocks: [record, ...state.blocks],
      isLoading: false,
    }));

    return record.id;
  },

  updateBlock: async (id, config) => {
    set({ error: null });

    const { error } = await supabase
      .from('dynamic_blocks')
      .update({ config: config as unknown as Json })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      blocks: state.blocks.map((b) => (b.id === id ? { ...b, config } : b)),
    }));
  },

  deleteBlock: async (id) => {
    set({ error: null });

    const { error } = await supabase.from('dynamic_blocks').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      blocks: state.blocks.filter((b) => b.id !== id),
    }));
  },

  assignToSignature: async (blockId, signatureId) => {
    set({ error: null });

    const { error } = await supabase
      .from('dynamic_blocks')
      .update({ signature_id: signatureId })
      .eq('id', blockId);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      blocks: state.blocks.map((b) => (b.id === blockId ? { ...b, signatureId } : b)),
    }));
  },
}));
