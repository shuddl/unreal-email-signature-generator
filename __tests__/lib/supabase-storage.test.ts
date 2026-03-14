type AuthStorageAdapter = {
  getItem: (key: string) => Promise<string | null>;
};

type SupabaseClientOptions = {
  auth: {
    storage: AuthStorageAdapter;
  };
};

const createClientMock = jest.fn((args: unknown[]) => args);

describe('supabase auth storage', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    // Match Expo web server-side render where localStorage is not available.
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  it('does not depend on native SecureStore APIs during web bootstrap', async () => {
    jest.doMock('@supabase/supabase-js', () => ({
      createClient: (...args: unknown[]) => {
        createClientMock(args);
        return { auth: {} };
      },
    }));
    jest.doMock('react-native-url-polyfill/auto', () => ({}));
    jest.doMock('react-native', () => ({
      Platform: { OS: 'web' },
    }));
    jest.doMock('expo-secure-store', () => ({}));
    jest.doMock('../../lib/constants/config', () => ({
      Config: {
        supabase: {
          url: 'https://example.supabase.co',
          anonKey: 'anon-key',
        },
      },
    }));

    jest.isolateModules(() => {
      require('../../lib/supabase');
    });

    const recordedArgs = createClientMock.mock.calls[0]?.[0] as
      | [string, string, SupabaseClientOptions]
      | undefined;

    expect(recordedArgs).toBeDefined();
    const options = recordedArgs?.[2];
    expect(options?.auth.storage).toBeDefined();

    if (!options) {
      throw new Error('Supabase client options were not captured');
    }

    await expect(options.auth.storage.getItem('sb-session')).resolves.toBeNull();
  });
});
