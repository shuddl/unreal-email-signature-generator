jest.mock('../../lib/supabase', () => ({
  supabase: {
    functions: { invoke: jest.fn() },
    auth: { signOut: jest.fn().mockResolvedValue({ error: null }) },
  },
}));

import { useAccountStore } from '../../lib/stores/account';
import { supabase } from '../../lib/supabase';

beforeEach(() => {
  jest.clearAllMocks();
  useAccountStore.setState({ isDeleting: false, error: null });
});

describe('useAccountStore.deleteAccount', () => {
  it('invokes delete-account with explicit confirmation and signs out on success', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: { deleted: true },
      error: null,
    });

    const ok = await useAccountStore.getState().deleteAccount();

    expect(ok).toBe(true);
    expect(supabase.functions.invoke).toHaveBeenCalledWith('delete-account', {
      body: { confirm: true },
    });
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(useAccountStore.getState().error).toBeNull();
    expect(useAccountStore.getState().isDeleting).toBe(false);
  });

  it('surfaces an error and does NOT sign out when deletion fails', async () => {
    (supabase.functions.invoke as jest.Mock).mockResolvedValue({
      data: null,
      error: { message: 'Account deletion failed' },
    });

    const ok = await useAccountStore.getState().deleteAccount();

    expect(ok).toBe(false);
    expect(useAccountStore.getState().error).toBeTruthy();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(useAccountStore.getState().isDeleting).toBe(false);
  });
});
