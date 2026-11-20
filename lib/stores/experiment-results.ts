// lib/stores/experiment-results.ts
// Manages persisted experiment evaluation results.
//
// Assumptions:
//   - experiment_results table has columns:
//       id, user_id, experiment_type, experiment_id, control_variant_id, winner_variant_id,
//       control_ctr, variant_ctr, uplift, is_significant, sample_size,
//       evaluated_at, status, created_at
//   - promoteWinner sets winner variant weight to 100 and all sibling variants to 0
//     so that 100% of traffic goes to the winner going forward.
//   - experimentId is the signatureId — the natural grouping key for a set of variants.
//   - status values: 'inconclusive' | 'variant_wins' | 'control_wins' | 'rolled_out'

import { create } from 'zustand';
import { supabase } from '../supabase';
import type { Database } from '../types/database';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ExperimentType = 'signature' | 'campaign';
export type ExperimentStatus = 'inconclusive' | 'variant_wins' | 'control_wins' | 'rolled_out';

export interface ExperimentResultRecord {
  id: string;
  userId: string;
  experimentType: ExperimentType;
  experimentId: string;
  controlVariantId: string;
  winnerVariantId: string | null;
  controlCtr: number;
  variantCtr: number;
  uplift: number;
  isSignificant: boolean;
  sampleSize: number;
  evaluatedAt: string;
  status: ExperimentStatus;
  createdAt: string;
}

type ExperimentResultRow = Database['public']['Tables']['experiment_results']['Row'];
type ExperimentResultInsert = Database['public']['Tables']['experiment_results']['Insert'];
type SignatureVariantUpdate = Database['public']['Tables']['signature_variants']['Update'];

export interface SaveResultInput {
  experimentId: string;
  experimentType: ExperimentType;
  controlVariantId: string;
  winnerVariantId: string | null;
  controlCtr: number;
  variantCtr: number;
  uplift: number;
  isSignificant: boolean;
  sampleSize: number;
  evaluatedAt: string;
  status: ExperimentStatus;
}

// ─── Mapper ──────────────────────────────────────────────────────────────────

function toRecord(row: ExperimentResultRow): ExperimentResultRecord {
  return {
    id: row.id,
    userId: row.user_id ?? '',
    experimentType: row.experiment_type as ExperimentType,
    experimentId: row.experiment_id,
    controlVariantId: row.control_variant_id ?? '',
    winnerVariantId: row.winner_variant_id,
    controlCtr: row.control_ctr ?? 0,
    variantCtr: row.variant_ctr ?? 0,
    uplift: row.uplift ?? 0,
    isSignificant: row.is_significant,
    sampleSize: row.sample_size ?? 0,
    evaluatedAt: row.evaluated_at,
    status: (row.status ?? 'inconclusive') as ExperimentStatus,
    createdAt: row.evaluated_at,
  };
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface ExperimentResultsStore {
  results: ExperimentResultRecord[];
  isLoading: boolean;
  error: string | null;

  /** Load all stored experiment results, newest first */
  loadResults: () => Promise<void>;

  /** Persist a new evaluation snapshot */
  saveResult: (data: SaveResultInput) => Promise<void>;

  /**
   * Promote a winner:
   * 1. Sets winner variant weight to 100, all siblings to 0.
   * 2. Inserts an experiment_results row recording the decision.
   */
  promoteWinner: (
    experimentId: string,
    winnerVariantId: string,
    allVariantIds: string[],
    evaluation: Omit<SaveResultInput, 'experimentId' | 'winnerVariantId' | 'status'>
  ) => Promise<void>;
}

export const useExperimentResultsStore = create<ExperimentResultsStore>((set, get) => ({
  results: [],
  isLoading: false,
  error: null,

  loadResults: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('experiment_results')
      .select('*')
      .order('evaluated_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      results: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  saveResult: async (data: SaveResultInput) => {
    set({ error: null });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      set({ error: 'Not authenticated' });
      return;
    }

    const row: ExperimentResultInsert = {
      user_id: user.id,
      experiment_type: data.experimentType,
      experiment_id: data.experimentId,
      control_variant_id: data.controlVariantId,
      winner_variant_id: data.winnerVariantId,
      control_ctr: data.controlCtr,
      variant_ctr: data.variantCtr,
      uplift: data.uplift,
      is_significant: data.isSignificant,
      sample_size: data.sampleSize,
      evaluated_at: data.evaluatedAt,
      status: data.status,
    };

    const { data: inserted, error } = await supabase
      .from('experiment_results')
      .insert(row)
      .select()
      .single();

    if (error) {
      set({ error: error.message });
      return;
    }

    if (inserted) {
      const record = toRecord(inserted);
      set((state) => ({
        results: [record, ...state.results],
      }));
    }
  },

  promoteWinner: async (experimentId, winnerVariantId, allVariantIds, evaluation) => {
    set({ error: null });

    // Step 1 — set winner to weight 100, all others to 0.
    // Two separate updates so the query is simple and auditable in logs.
    const loserIds = allVariantIds.filter((id) => id !== winnerVariantId);

    if (loserIds.length > 0) {
      const loserUpdates: SignatureVariantUpdate = {
        weight: 0,
        updated_at: new Date().toISOString(),
      };
      const { error: loserErr } = await supabase
        .from('signature_variants')
        .update(loserUpdates)
        .in('id', loserIds);

      if (loserErr) {
        set({ error: loserErr.message });
        return;
      }
    }

    const winnerUpdates: SignatureVariantUpdate = {
      weight: 100,
      updated_at: new Date().toISOString(),
    };
    const { error: winnerErr } = await supabase
      .from('signature_variants')
      .update(winnerUpdates)
      .eq('id', winnerVariantId);

    if (winnerErr) {
      set({ error: winnerErr.message });
      return;
    }

    // Step 2 — insert the experiment result record.
    await get().saveResult({
      experimentId,
      winnerVariantId,
      status: 'rolled_out',
      ...evaluation,
    });
  },
}));
