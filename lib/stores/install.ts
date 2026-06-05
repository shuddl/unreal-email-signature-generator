import { create } from 'zustand';
import * as Clipboard from 'expo-clipboard';
import { useSignatureStore } from './signatures';
import { supabase } from '../supabase';
import { preflightEmailSafety } from '../html-generator/preflight';

interface InstallStore {
  isCopying: boolean;
  isSendingTest: boolean;
  copyError: string | null;
  testEmailError: string | null;

  copySignatureHTML: (signatureId: string) => Promise<void>;
  sendTestEmail: (signatureId: string) => Promise<void>;
}

export const useInstallStore = create<InstallStore>((set) => ({
  isCopying: false,
  isSendingTest: false,
  copyError: null,
  testEmailError: null,

  copySignatureHTML: async (signatureId: string) => {
    set({ isCopying: true, copyError: null });

    const { signatures } = useSignatureStore.getState();
    const sig = signatures.find((s) => s.id === signatureId);

    if (!sig) {
      set({ isCopying: false, copyError: 'Signature not found' });
      return;
    }

    if (!sig.html) {
      set({ isCopying: false, copyError: 'Signature has no HTML to copy' });
      return;
    }

    // Tracking is on by default: refuse to install a signature that should be
    // tracked but has none configured (e.g. the worker URL was missing when it
    // was saved). The user must configure the worker URL and re-save, or
    // explicitly opt out of tracking for this signature.
    if (sig.config && !sig.config.trackingOptOut && !sig.config.tracking) {
      set({
        isCopying: false,
        copyError:
          'Tracking is not configured for this signature. Set the Cloudflare worker URL and re-save it, or turn off tracking before installing.',
      });
      return;
    }

    // Email-safety preflight: refuse to install markup that email clients block
    // or strip (scripts, iframes, forms, JS handlers, unsafe URLs).
    const preflight = preflightEmailSafety(sig.html);
    if (!preflight.ok) {
      set({
        isCopying: false,
        copyError: `This signature contains email-unsafe markup and cannot be installed: ${preflight.violations[0]}`,
      });
      return;
    }

    try {
      await Clipboard.setStringAsync(sig.html);
      set({ isCopying: false });
    } catch {
      set({ isCopying: false, copyError: 'Failed to copy to clipboard' });
    }
  },

  sendTestEmail: async (signatureId: string) => {
    set({ isSendingTest: true, testEmailError: null });

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      set({ isSendingTest: false, testEmailError: 'Not authenticated' });
      return;
    }

    const { error } = await supabase.functions.invoke('send-test-email', {
      body: { signatureId },
    });

    if (error) {
      set({ isSendingTest: false, testEmailError: error.message });
      return;
    }

    set({ isSendingTest: false });
  },
}));
