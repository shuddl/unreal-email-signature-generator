import { useAuthStore } from '../../lib/stores/auth';

// Reset store between tests
beforeEach(() => {
  useAuthStore.setState({
    session: null,
    user: null,
    isLoading: true,
    isAuthenticated: false,
  });
});

describe('auth store', () => {
  it('starts with no session and loading true', () => {
    const state = useAuthStore.getState();
    expect(state.session).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isLoading).toBe(true);
    expect(state.isAuthenticated).toBe(false);
  });

  it('setSession updates session, user, and isAuthenticated', () => {
    const mockSession = {
      access_token: 'token',
      refresh_token: 'refresh',
      user: { id: '123', email: 'test@test.com' },
    };

    useAuthStore.getState().setSession(mockSession as any);

    const state = useAuthStore.getState();
    expect(state.session).toBe(mockSession);
    expect(state.user).toBe(mockSession.user);
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLoading).toBe(false);
  });

  it('setSession with null clears auth state', () => {
    useAuthStore.getState().setSession(null);

    const state = useAuthStore.getState();
    expect(state.session).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
  });
});
