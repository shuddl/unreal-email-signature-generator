import { create } from 'zustand';
import { supabase } from '../supabase';
import { useSignatureStore } from './signatures';
import type { SignatureConfig } from '../html-generator/types';
import type { Json } from '../types/database';
import type { VersionRecord } from '../types/template';

interface VersionRow {
  id: string;
  signature_id: string;
  version: number;
  config: Json;
  html: string | null;
  change_summary: string | null;
  changed_by: string | null;
  created_at: string;
}

function toVersionRecord(row: VersionRow): VersionRecord {
  return {
    id: row.id,
    signatureId: row.signature_id,
    version: row.version,
    config: row.config as unknown as SignatureConfig,
    html: row.html,
    changeSummary: row.change_summary,
    createdAt: row.created_at,
  };
}

interface VersionStore {
  versions: VersionRecord[];
  isLoading: boolean;
  error: string | null;

  loadVersions: (signatureId: string) => Promise<void>;
  rollbackToVersion: (signatureId: string, versionId: string) => Promise<void>;
}

export const useVersionStore = create<VersionStore>((set, get) => ({
  versions: [],
  isLoading: false,
  error: null,

  loadVersions: async (signatureId: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('signature_versions')
      .select()
      .eq('signature_id', signatureId)
      .order('version', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      versions: (data ?? []).map(toVersionRecord),
      isLoading: false,
    });
  },

  rollbackToVersion: async (signatureId: string, versionId: string) => {
    const { versions } = get();
    const version = versions.find((v) => v.id === versionId);
    if (!version) {
      throw new Error('Version not found');
    }

    const config: SignatureConfig = JSON.parse(JSON.stringify(version.config));
    await useSignatureStore.getState().updateSignature(signatureId, config);
  },
}));
