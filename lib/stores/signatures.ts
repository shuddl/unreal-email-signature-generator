import { create } from 'zustand';
import { supabase } from '../supabase';
import { generateSignatureHTML } from '../html-generator';
import { generateChangeSummary } from '../lifecycle/change-summary';
import { usePlanStore } from './plan';
import type { SignatureConfig } from '../html-generator/types';
import type { Json } from '../types/database';

// ─── Types ──────────────────────────────────────────────────────────────────

interface SignatureRow {
  id: string;
  user_id: string;
  name: string;
  config: Json;
  html: string | null;
  version: number;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface SignatureRecord {
  id: string;
  name: string;
  config: SignatureConfig;
  html: string | null;
  version: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SignatureStore {
  signatures: SignatureRecord[];
  currentId: string | null;
  isLoading: boolean;
  error: string | null;

  loadSignatures: () => Promise<void>;
  createSignature: (name?: string) => Promise<string>;
  updateSignature: (id: string, config: SignatureConfig) => Promise<boolean>;
  updateSignatureOrThrow: (id: string, config: SignatureConfig) => Promise<void>;
  deleteSignature: (id: string) => Promise<void>;
  renameSignature: (id: string, name: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;
  setCurrentId: (id: string | null) => void;
  getCurrentConfig: () => SignatureConfig | null;
}

type SupabaseErrorLike = {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
};

type SignatureFunctionPayload = {
  signatures?: SignatureRow[];
};

// ─── Default Config ─────────────────────────────────────────────────────────

const DEFAULT_CONFIG: SignatureConfig = {
  layout: 'vertical',
  blocks: [],
  styles: {
    primaryColor: '#0A1628',
    secondaryColor: '#64748B',
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: 14,
    lineHeight: 1.4,
    linkColor: '#2563EB',
    maxWidth: 600,
  },
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRecord(row: SignatureRow): SignatureRecord {
  return {
    id: row.id,
    name: row.name,
    config: row.config as unknown as SignatureConfig,
    html: row.html,
    version: row.version,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function logSignatureLoadFailure(error: SupabaseErrorLike) {
  console.error('[signatures] load failed', {
    message: error.message,
    code: error.code ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
  });
}

function isOrgMembersRecursionError(error: SupabaseErrorLike) {
  return (
    error.code === '42P17'
    || /infinite recursion detected in policy/i.test(error.message)
  );
}

async function loadSignaturesViaFunction() {
  const { data, error } = await supabase.functions.invoke('list-signatures');
  const payload = data as SignatureFunctionPayload | null;

  if (error) {
    return { data: [] as SignatureRecord[], error };
  }

  return {
    data: (payload?.signatures ?? []).map(toRecord),
    error: null,
  };
}

// ─── Store ──────────────────────────────────────────────────────────────────

export const useSignatureStore = create<SignatureStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  signatures: [],
  currentId: null,
  isLoading: false,
  error: null,

  // ─── Actions ────────────────────────────────────────────────────────────

  loadSignatures: async () => {
    set({ isLoading: true, error: null });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      set({
        isLoading: false,
        error: authError?.message ?? 'Not authenticated',
      });
      return;
    }

    const { data, error } = await supabase
      .from('signatures')
      .select()
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      logSignatureLoadFailure(error);

      let fallbackMessage: string | null = null;

      if (isOrgMembersRecursionError(error)) {
        const fallbackResult = await loadSignaturesViaFunction();

        if (!fallbackResult.error) {
          set({
            signatures: fallbackResult.data,
            isLoading: false,
            error: null,
          });
          return;
        }

        fallbackMessage = fallbackResult.error.message;
      }

      set({ isLoading: false, error: fallbackMessage ?? error.message });
      return;
    }

    set({
      signatures: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  createSignature: async (name?: string) => {
    set({ error: null });

    const { signatures } = get();
    const { canCreateSignature } = usePlanStore.getState();
    if (!canCreateSignature(signatures.length)) {
      set({ error: 'plan_limit_exceeded: Free plan allows 1 signature. Upgrade to Pro for unlimited signatures.' });
      return '';
    }

    const sigName = name ?? 'Untitled Signature';
    const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as SignatureConfig;
    const { html } = generateSignatureHTML(config);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const message = authError?.message ?? 'Not authenticated';
      set({ error: message });
      throw new Error(message);
    }

    const now = new Date().toISOString();
    const id = globalThis.crypto?.randomUUID?.() ?? `sig_${Date.now()}`;
    const localRecord: SignatureRecord = {
      id,
      name: sigName,
      config,
      html,
      version: 1,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    };

    const insertResult = await supabase
      .from('signatures')
      .insert({
        id,
        user_id: user.id,
        name: sigName,
        config: config as unknown as Json,
        html,
      });

    if (insertResult.error) {
      set({ error: insertResult.error.message });
      throw new Error(insertResult.error.message);
    }

    set((state) => ({
      signatures: [localRecord, ...state.signatures],
    }));

    return localRecord.id;
  },

  updateSignature: async (id: string, config: SignatureConfig) => {
    set({ error: null });

    const { html, trackedLinks } = generateSignatureHTML(config);
    const { signatures } = get();
    const existing = signatures.find((s) => s.id === id);
    const newVersion = existing ? existing.version + 1 : 1;

    // Snapshot the previous version before overwriting
    if (existing) {
      const changeSummary = generateChangeSummary(existing.config, config);
      const { error: snapshotError } = await supabase.from('signature_versions').insert({
        signature_id: id,
        version: existing.version,
        config: existing.config as unknown as Json,
        html: existing.html,
        change_summary: changeSummary,
      });

      if (snapshotError) {
        // version snapshot failed — non-critical, signature saved successfully
      }

      // Enforce 20-version cap: bulk delete oldest if over limit
      const { data: versions } = await supabase
        .from('signature_versions')
        .select('id')
        .eq('signature_id', id)
        .order('version', { ascending: true });

      if (versions && versions.length > 20) {
        const idsToDelete = versions.slice(0, versions.length - 20).map((v) => v.id);
        await supabase.from('signature_versions').delete().in('id', idsToDelete);
      }
    }

    const { error } = await supabase
      .from('signatures')
      .update({
        config: config as unknown as Json,
        html,
        version: newVersion,
      })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return false;
    }

    // Upsert tracked links so the click handler can resolve short codes
    if (trackedLinks.length > 0) {
      const { error: trackedLinksError } = await supabase.from('tracked_links').upsert(
        trackedLinks.map((link) => ({
          signature_id: id,
          destination_url: link.destinationUrl,
          label: link.label ?? null,
          short_code: link.shortCode,
        })),
        { onConflict: 'short_code' }
      );

      if (trackedLinksError) {
        set({ error: trackedLinksError.message });
        return false;
      }
    }

    set((state) => ({
      signatures: state.signatures.map((s) =>
        s.id === id
          ? { ...s, config, html, version: newVersion, updatedAt: new Date().toISOString() }
          : s
      ),
    }));

    return true;
  },

  updateSignatureOrThrow: async (id: string, config: SignatureConfig) => {
    const ok = await get().updateSignature(id, config);
    if (!ok) {
      const { error } = get();
      throw new Error(error ?? 'Failed to update signature');
    }
  },

  deleteSignature: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('signatures').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      signatures: state.signatures.filter((s) => s.id !== id),
      currentId: state.currentId === id ? null : state.currentId,
    }));
  },

  renameSignature: async (id: string, name: string) => {
    set({ error: null });

    const { error } = await supabase.from('signatures').update({ name }).eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      signatures: state.signatures.map((s) => (s.id === id ? { ...s, name } : s)),
    }));
  },

  setDefault: async (id: string) => {
    set({ error: null });

    const { signatures } = get();

    // Reset all defaults and set new one in parallel
    const resetPromises = signatures
      .filter((sig) => sig.isDefault && sig.id !== id)
      .map((sig) => supabase.from('signatures').update({ is_default: false }).eq('id', sig.id));

    const results = await Promise.all([
      ...resetPromises,
      supabase.from('signatures').update({ is_default: true }).eq('id', id),
    ]);

    const error = results.find((r) => r.error)?.error;

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      signatures: state.signatures.map((s) => ({
        ...s,
        isDefault: s.id === id,
      })),
    }));
  },

  setCurrentId: (id: string | null) => {
    set({ currentId: id });
  },

  getCurrentConfig: () => {
    const { signatures, currentId } = get();
    if (!currentId) return null;

    const sig = signatures.find((s) => s.id === currentId);
    return sig?.config ?? null;
  },
}));
