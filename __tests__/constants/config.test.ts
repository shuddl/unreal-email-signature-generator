/**
 * Tests for runtime config validation. The app crashes with cryptic
 * "network error" toasts if Supabase env vars are missing or still set
 * to placeholders, so getConfigError() must catch every variant.
 */

describe('getConfigError', () => {
  const ORIGINAL = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL };
    jest.resetModules();
  });

  function load() {
    // Re-require so the freshly set env vars are picked up.
    let mod: typeof import('../../lib/constants/config');
    jest.isolateModules(() => {
      mod = require('../../lib/constants/config');
    });
    // @ts-expect-error assigned in isolateModules
    return mod.getConfigError();
  }

  it('returns null when both supabase vars are real values', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc123.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'eyJrealkey';
    expect(load()).toBeNull();
  });

  it('flags missing url', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = '';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'eyJrealkey';
    const err = load();
    expect(err).toMatch(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('flags missing anon key', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = '';
    const err = load();
    expect(err).toMatch(/EXPO_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it('flags placeholder url copied verbatim from .env.example', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://your-project-id.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'eyJrealkey';
    const err = load();
    expect(err).toMatch(/placeholder/);
  });

  it('flags placeholder anon key', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'your-anon-key';
    const err = load();
    expect(err).toMatch(/placeholder/);
  });

  it('mentions .env.example in remediation guidance', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = '';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = '';
    const err = load();
    expect(err).toMatch(/\.env\.example/);
  });
});
