import { create } from 'zustand';
import { supabase } from '../supabase';

interface AccountStore {
  isDeleting: boolean;
  error: string | null;
  /**
   * Permanently deletes the signed-in user's account via the delete-account
   * edge function, then signs out locally. Returns true on success.
   */
  deleteAccount: () => Promise<boolean>;
}

export const useAccountStore = create<AccountStore>((set) => ({
  isDeleting: false,
  error: null,

  deleteAccount: async () => {
    set({ isDeleting: true, error: null });

    const { error } = await supabase.functions.invoke('delete-account', {
      body: { confirm: true },
    });

    if (error) {
      const message =
        (error as { message?: string })?.message ||
        'Could not delete your account. Please try again.';
      set({ isDeleting: false, error: message });
      return false;
    }

    // Server-side deletion succeeded — clear the local session.
    await supabase.auth.signOut();
    set({ isDeleting: false, error: null });
    return true;
  },
}));
