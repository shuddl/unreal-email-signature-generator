import { create } from 'zustand';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import type { EnrichmentResult } from '../types/enrichment';

interface EnrichmentStore {
  result: EnrichmentResult | null;
  isLoading: boolean;
  error: string | null;
  enrich: (email: string) => Promise<void>;
  clear: () => void;
}

function buildFallbackEnrichmentResult(email: string, websiteOverride?: string): EnrichmentResult {
  const domain = email.split('@')[1]?.toLowerCase() ?? '';
  const website = websiteOverride ?? (domain ? `https://${domain}` : '');

  return {
    individual: {
      fullName: null,
      headshotUrl: null,
      email,
      confidence: {},
    },
    company: {
      name: null,
      description: null,
      logoUrl: null,
      website,
      socialLinks: [],
      brandColors: { primary: null, secondary: null },
      phone: null,
      address: null,
      confidence: {},
    },
    cachedAt: new Date().toISOString(),
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === 'string' && maybeMessage.length > 0) {
      return maybeMessage;
    }
  }

  return 'Lookup failed';
}

export const useEnrichmentStore = create<EnrichmentStore>((set) => ({
  result: null,
  isLoading: false,
  error: null,

  enrich: async (email: string) => {
    set({ isLoading: true, error: null });

    try {
      const { data, error } = await supabase.functions.invoke('enrich', {
        body: { email },
      });

      if (error) {
        // Try to extract the real error message from the edge function response body
        let message = error.message;
        let responseError: string | null = null;
        if (error instanceof FunctionsHttpError) {
          try {
            const body = await error.context.json();
            if (body?.error) {
              responseError = body.error;
              message = body.error;
            }
          } catch {
            // JSON parse failed — fall back to the generic message
          }
        }
        console.error('[enrichment] lookup failed', {
          email,
          message: error.message,
          responseError,
        });
        set({
          isLoading: false,
          error: message,
          result: buildFallbackEnrichmentResult(email),
        });
        return;
      }

      if (data && data.individual && data.company) {
        set({ isLoading: false, result: data as EnrichmentResult });
      } else {
        console.error('[enrichment] lookup returned unexpected payload', { email, data });
        set({
          isLoading: false,
          error: 'Unexpected response format',
          result: buildFallbackEnrichmentResult(
            email,
            typeof (data as { company?: { website?: string } } | null)?.company?.website ===
              'string'
              ? (data as { company: { website: string } }).company.website
              : undefined
          ),
        });
      }
    } catch (error) {
      const message = getErrorMessage(error);
      console.error('[enrichment] lookup crashed', { email, message });
      set({
        isLoading: false,
        error: message,
        result: buildFallbackEnrichmentResult(email),
      });
    }
  },

  clear: () => set({ result: null, isLoading: false, error: null }),
}));
