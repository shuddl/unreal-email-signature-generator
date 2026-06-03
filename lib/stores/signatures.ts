import { create } from 'zustand';
import { supabase } from '../supabase';
import { generateSignatureHTML } from '../html-generator';
import { ensureSignatureTracking } from '../html-generator/ensure-tracking';
import { generateChangeSummary } from '../lifecycle/change-summary';
import { Config } from '../constants/config';
import { usePlanStore } from './plan';
import type { SignatureConfig, TrackedLink } from '../html-generator/types';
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

function logSignatureCreateFallback(error: SupabaseErrorLike) {
  console.error('[signatures] create fallback to local draft', {
    message: error.message,
    code: error.code ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
  });
}

function logSignatureUpdateFallback(error: SupabaseErrorLike) {
  console.error('[signatures] update fallback to local state', {
    message: error.message,
    code: error.code ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
  });
}

function toSupabaseErrorLike(error: unknown, fallbackMessage: string): SupabaseErrorLike {
  if (typeof error === 'object' && error !== null) {
    const maybeError = error as SupabaseErrorLike;
    if (typeof maybeError.message === 'string' && maybeError.message.length > 0) {
      return maybeError;
    }
  }

  if (error instanceof Error && error.message.length > 0) {
    return { message: error.message };
  }

  return { message: fallbackMessage };
}

function isOrgMembersRecursionError(error: SupabaseErrorLike) {
  return error.code === '42P17' || /infinite recursion detected in policy/i.test(error.message);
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

/**
 * Upserts tracked link rows so the worker click handler can resolve short codes.
 * Returns a Supabase-like error on failure, or null on success / when there are
 * no links to persist.
 */
async function upsertTrackedLinks(
  signatureId: string,
  trackedLinks: TrackedLink[]
): Promise<SupabaseErrorLike | null> {
  if (trackedLinks.length === 0) {
    return null;
  }

  const { error } = await supabase.from('tracked_links').upsert(
    trackedLinks.map((link) => ({
      signature_id: signatureId,
      destination_url: link.destinationUrl,
      label: link.label ?? null,
      short_code: link.shortCode,
    })),
    { onConflict: 'short_code' }
  );

  return error ?? null;
}

/**
 * Removes tracked link rows for a signature whose short codes are no longer
 * present (links the user deleted). Best-effort cleanup. An empty set removes
 * all tracked links for the signature.
 */
async function deleteStaleTrackedLinks(
  signatureId: string,
  currentShortCodes: string[]
): Promise<SupabaseErrorLike | null> {
  const base = supabase.from('tracked_links').delete().eq('signature_id', signatureId);
  const query =
    currentShortCodes.length > 0
      ? base.not('short_code', 'in', `(${currentShortCodes.join(',')})`)
      : base;

  const { error } = await query;
  return error ?? null;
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

    let data: SignatureRow[] | null = null;
    let error: SupabaseErrorLike | null = null;

    try {
      const queryResult = await supabase
        .from('signatures')
        .select()
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });
      data = (queryResult.data as SignatureRow[] | null) ?? null;
      error = queryResult.error;
    } catch (unexpectedError) {
      error = toSupabaseErrorLike(unexpectedError, 'Failed to load signatures');
    }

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
      set({
        error:
          'plan_limit_exceeded: Free plan allows 1 signature. Upgrade to Pro for unlimited signatures.',
      });
      return '';
    }

    const sigName = name ?? 'Untitled Signature';
    const now = new Date().toISOString();
    const id =
      globalThis.crypto?.randomUUID?.() ??
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    // Tracking is on by default — inject the open pixel + link wrapping for this id.
    const config = ensureSignatureTracking(
      JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as SignatureConfig,
      id,
      Config.cloudflare.workerUrl
    );
    const { html, trackedLinks } = generateSignatureHTML(config);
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

    const persistLocalRecord = () => {
      set((state) => {
        const alreadyPresent = state.signatures.some(
          (signature) => signature.id === localRecord.id
        );
        if (alreadyPresent) {
          return state;
        }
        return {
          signatures: [localRecord, ...state.signatures],
          error: null,
        };
      });
      return localRecord.id;
    };

    let userId: string | null = null;
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        logSignatureCreateFallback(
          toSupabaseErrorLike(authError ?? { message: 'Not authenticated' }, 'Not authenticated')
        );
        return persistLocalRecord();
      }

      userId = user.id;
    } catch (unexpectedError) {
      logSignatureCreateFallback(toSupabaseErrorLike(unexpectedError, 'Failed to authenticate'));
      return persistLocalRecord();
    }

    try {
      const insertResult = await supabase.from('signatures').insert({
        id,
        user_id: userId,
        name: sigName,
        config: config as unknown as Json,
        html,
      });

      const insertError = (insertResult as { error?: SupabaseErrorLike | null }).error ?? null;
      if (insertError) {
        logSignatureCreateFallback(insertError);
        return persistLocalRecord();
      }
    } catch (unexpectedError) {
      logSignatureCreateFallback(
        toSupabaseErrorLike(unexpectedError, 'Failed to create signature')
      );
      return persistLocalRecord();
    }

    // Persist tracked link rows so wrapped links resolve before install.
    // Non-fatal: surface the error but keep the created draft.
    const trackedLinksError = await upsertTrackedLinks(id, trackedLinks);
    if (trackedLinksError) {
      set({ error: trackedLinksError.message });
    }

    return persistLocalRecord();
  },

  updateSignature: async (id: string, config: SignatureConfig) => {
    set({ error: null });

    // Tracking is on by default — re-inject for this id before rendering/persisting.
    const trackedConfig = ensureSignatureTracking(config, id, Config.cloudflare.workerUrl);
    const { html, trackedLinks } = generateSignatureHTML(trackedConfig);
    const { signatures } = get();
    const existing = signatures.find((s) => s.id === id);
    const newVersion = existing ? existing.version + 1 : 1;
    const nowIso = new Date().toISOString();

    const applyLocalUpdate = () => {
      set((state) => ({
        signatures: state.signatures.map((s) =>
          s.id === id
            ? { ...s, config: trackedConfig, html, version: newVersion, updatedAt: nowIso }
            : s
        ),
      }));
    };

    // Snapshot the previous version before overwriting
    if (existing) {
      const changeSummary = generateChangeSummary(existing.config, trackedConfig);
      try {
        const { error: snapshotError } = await supabase.from('signature_versions').insert({
          signature_id: id,
          version: existing.version,
          config: existing.config as unknown as Json,
          html: existing.html,
          change_summary: changeSummary,
        });

        if (snapshotError) {
          // version snapshot failed — non-critical, signature save should continue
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
      } catch {
        // Versioning should not block editing.
      }
    }

    let updateError: SupabaseErrorLike | null = null;
    try {
      const { error } = await supabase
        .from('signatures')
        .update({
          config: trackedConfig as unknown as Json,
          html,
          version: newVersion,
        })
        .eq('id', id);
      updateError = error;
    } catch (unexpectedError) {
      updateError = toSupabaseErrorLike(unexpectedError, 'Failed to update signature');
    }

    if (updateError) {
      logSignatureUpdateFallback(updateError);
      applyLocalUpdate();
      set({ error: null });
      return true;
    }

    // Upsert tracked links so the click handler can resolve short codes
    const trackedLinksError = await upsertTrackedLinks(id, trackedLinks);
    if (trackedLinksError) {
      set({ error: trackedLinksError.message });
      return false;
    }

    // Best-effort: remove tracked links whose URLs are no longer present.
    await deleteStaleTrackedLinks(
      id,
      trackedLinks.map((link) => link.shortCode)
    );

    applyLocalUpdate();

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

    try {
      const { error } = await supabase.from('signatures').delete().eq('id', id);
      if (error) {
        logSignatureUpdateFallback(error);
      }
    } catch (unexpectedError) {
      logSignatureUpdateFallback(
        toSupabaseErrorLike(unexpectedError, 'Failed to delete signature')
      );
    }

    set((state) => ({
      signatures: state.signatures.filter((s) => s.id !== id),
      currentId: state.currentId === id ? null : state.currentId,
      error: null,
    }));
  },

  renameSignature: async (id: string, name: string) => {
    set({ error: null });

    try {
      const { error } = await supabase.from('signatures').update({ name }).eq('id', id);
      if (error) {
        logSignatureUpdateFallback(error);
      }
    } catch (unexpectedError) {
      logSignatureUpdateFallback(
        toSupabaseErrorLike(unexpectedError, 'Failed to rename signature')
      );
    }

    set((state) => ({
      signatures: state.signatures.map((s) => (s.id === id ? { ...s, name } : s)),
      error: null,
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
      logSignatureUpdateFallback(error);
    }

    set((state) => ({
      signatures: state.signatures.map((s) => ({
        ...s,
        isDefault: s.id === id,
      })),
      error: null,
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
