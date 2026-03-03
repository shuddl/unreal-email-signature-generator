import { create } from 'zustand';
import * as Clipboard from 'expo-clipboard';
import { useSignatureStore } from './signatures';
import { supabase } from '../supabase';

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
