// ─── Mock Supabase ──────────────────────────────────────────────────────────
//
// jest.mock is hoisted above imports, so we define the mock inline.
// We use module-level variables (via global) to control mock behavior per test.

let mockRows: any[] = [];
let mockShouldError = false;
let mockQueryError: { message: string; code?: string; details?: string; hint?: string } | null =
  null;
let mockAuthUser: { id: string } | null = { id: 'user_123' };
let mockAuthError: { message: string } | null = null;
let mockInsertSelectShouldError = false;
let mockInsertSelectError: {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
} | null = null;
let mockFunctionData: unknown = null;
let mockFunctionError: { message: string } | null = null;
let mockTrackedLinksDeleteNotCalls: { col: string; op: string; val: string }[] = [];

jest.mock('../../lib/supabase', () => {
  // This factory runs once at module load. We return a mock `supabase` object
  // whose `from` method produces chainable query builders.
  return {
    supabase: {
      auth: {
        getUser: jest.fn().mockImplementation(async () => ({
          data: { user: mockAuthUser },
          error: mockAuthError,
        })),
      },
      functions: {
        invoke: jest.fn().mockImplementation(async () => ({
          data: mockFunctionData,
          error: mockFunctionError,
        })),
      },
      from: jest.fn((table: string) => {
        if (table === 'signature_versions') {
          return {
            insert: jest.fn().mockResolvedValue({ error: null }),
            select: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                order: jest.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
            delete: jest.fn().mockReturnValue({
              eq: jest.fn().mockResolvedValue({ error: null }),
              in: jest.fn().mockResolvedValue({ error: null }),
            }),
          };
        }
        if (table === 'tracked_links') {
          return {
            upsert: jest.fn().mockResolvedValue({ error: null }),
            delete: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                not: jest.fn().mockImplementation((col: string, op: string, val: string) => {
                  mockTrackedLinksDeleteNotCalls.push({ col, op, val });
                  return Promise.resolve({ error: null });
                }),
                then: (resolve: (value: { error: null }) => void) => resolve({ error: null }),
              }),
            }),
          };
        }
        return {
          select: jest.fn().mockImplementation(() => ({
            eq: jest.fn().mockImplementation((col: string, val: string) => ({
              order: jest.fn().mockImplementation(() => {
                if (mockShouldError) {
                  return Promise.resolve({
                    data: null,
                    error: mockQueryError ?? { message: 'DB error' },
                  });
                }
                return Promise.resolve({
                  data: mockRows.filter((row) => row[col] === val),
                  error: null,
                });
              }),
            })),
            order: jest.fn().mockImplementation(() => {
              if (mockShouldError) {
                return Promise.resolve({
                  data: null,
                  error: mockQueryError ?? { message: 'DB error' },
                });
              }
              return Promise.resolve({ data: [...mockRows], error: null });
            }),
          })),
          insert: jest.fn().mockImplementation((row: any) => {
            const newRow = {
              id: row.id ?? `sig_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
              user_id: row.user_id ?? 'user_123',
              name: row.name ?? 'Untitled Signature',
              config: row.config,
              html: row.html ?? null,
              version: row.version ?? 1,
              is_default: row.is_default ?? false,
              created_at: row.created_at ?? new Date().toISOString(),
              updated_at: row.updated_at ?? new Date().toISOString(),
            };
            mockRows.push(newRow);
            const insertBuilder = {
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockImplementation(() => {
                  if (mockInsertSelectShouldError) {
                    return Promise.resolve({
                      data: null,
                      error: mockInsertSelectError ?? { message: 'Insert select error' },
                    });
                  }
                  if (mockShouldError) {
                    return Promise.resolve({ data: null, error: { message: 'Insert error' } });
                  }
                  return Promise.resolve({ data: newRow, error: null });
                }),
              }),
            };
            if (mockShouldError) {
              return Promise.resolve({ error: { message: 'Insert error' } });
            }
            return insertBuilder;
          }),
          update: jest.fn().mockImplementation((updates: any) => ({
            eq: jest.fn().mockImplementation((col: string, val: string) => {
              const idx = mockRows.findIndex((r: any) => r[col] === val);
              if (idx !== -1) {
                mockRows[idx] = { ...mockRows[idx], ...updates };
              }
              if (mockShouldError) {
                return Promise.resolve({ error: { message: 'Update error' } });
              }
              return Promise.resolve({ error: null });
            }),
          })),
          delete: jest.fn().mockReturnValue({
            eq: jest.fn().mockImplementation((col: string, val: string) => {
              mockRows = mockRows.filter((r: any) => r[col] !== val);
              if (mockShouldError) {
                return Promise.resolve({ error: { message: 'Delete error' } });
              }
              return Promise.resolve({ error: null });
            }),
          }),
        };
      }),
    },
  };
});

// ─── Mock generateSignatureHTML ─────────────────────────────────────────────

jest.mock('../../lib/html-generator', () => ({
  generateSignatureHTML: jest.fn().mockReturnValue({
    html: '<div>mock signature</div>',
    trackedLinks: [],
  }),
}));

// ─── Mock generateChangeSummary ─────────────────────────────────────────────

jest.mock('../../lib/lifecycle/change-summary', () => ({
  generateChangeSummary: jest.fn().mockReturnValue('Updated styles'),
}));

jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: {
    getState: jest.fn().mockReturnValue({
      canCreateSignature: jest.fn().mockReturnValue(true),
    }),
  },
}));

// ─── Mock Config (known worker URL for deterministic tracking) ──────────────

jest.mock('../../lib/constants/config', () => ({
  Config: {
    supabase: { url: 'https://test.supabase.co', anonKey: 'test-anon' },
    cloudflare: { workerUrl: 'https://t.test.workers.dev' },
    revenueCat: { apiKey: 'test' },
    cdn: { iconsBase: 'https://cdn.test/icons' },
  },
}));

// ─── Import after mocks ────────────────────────────────────────────────────

import { useSignatureStore } from '../../lib/stores/signatures';

// ─── Reset state between tests ─────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mockRows = [];
  mockShouldError = false;
  mockQueryError = null;
  mockAuthUser = { id: 'user_123' };
  mockAuthError = null;
  mockInsertSelectShouldError = false;
  mockInsertSelectError = null;
  mockFunctionData = null;
  mockFunctionError = null;
  mockTrackedLinksDeleteNotCalls = [];

  useSignatureStore.setState({
    signatures: [],
    currentId: null,
    isLoading: false,
    error: null,
  });
});

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('signature store', () => {
  describe('initial state', () => {
    it('starts with empty signatures array', () => {
      const state = useSignatureStore.getState();
      expect(state.signatures).toEqual([]);
    });

    it('starts with currentId as null', () => {
      const state = useSignatureStore.getState();
      expect(state.currentId).toBeNull();
    });

    it('starts with isLoading false', () => {
      const state = useSignatureStore.getState();
      expect(state.isLoading).toBe(false);
    });

    it('starts with error as null', () => {
      const state = useSignatureStore.getState();
      expect(state.error).toBeNull();
    });
  });

  describe('createSignature', () => {
    it('returns an id string', async () => {
      const id = await useSignatureStore.getState().createSignature();
      expect(typeof id).toBe('string');
      expect(id.length).toBeGreaterThan(0);
    });

    it('adds the signature to the local array', async () => {
      await useSignatureStore.getState().createSignature('My Sig');

      const state = useSignatureStore.getState();
      expect(state.signatures).toHaveLength(1);
      expect(state.signatures[0].name).toBe('My Sig');
    });

    it('uses default name when none provided', async () => {
      await useSignatureStore.getState().createSignature();

      const state = useSignatureStore.getState();
      expect(state.signatures[0].name).toBe('Untitled Signature');
    });

    it('rejects creation when plan limit is exceeded', async () => {
      const { usePlanStore } = require('../../lib/stores/plan');
      usePlanStore.getState().canCreateSignature.mockReturnValue(false);

      const store = useSignatureStore.getState();
      const before = store.signatures.length;

      await store.createSignature('Over Limit');

      expect(useSignatureStore.getState().signatures.length).toBe(before);
      expect(useSignatureStore.getState().error).toMatch(/limit|plan|upgrade/i);

      usePlanStore.getState().canCreateSignature.mockReturnValue(true);
    });

    it('creates a local draft even when the insert follow-up select is blocked', async () => {
      mockInsertSelectShouldError = true;
      mockInsertSelectError = {
        message: 'infinite recursion detected in policy for relation "org_members"',
        code: '42P17',
      };

      const id = await useSignatureStore.getState().createSignature('Draft');

      const state = useSignatureStore.getState();
      expect(id).toBeTruthy();
      expect(state.signatures).toHaveLength(1);
      expect(state.signatures[0].id).toBe(id);
      expect(state.signatures[0].name).toBe('Draft');
      expect(state.error).toBeNull();
    });

    it('enables tracking by default on create (open pixel + link wrapping)', async () => {
      const id = await useSignatureStore.getState().createSignature('Tracked');

      const sig = useSignatureStore.getState().signatures.find((s) => s.id === id);
      expect(sig!.config.tracking).toEqual({
        signatureId: id,
        workerBaseUrl: 'https://t.test.workers.dev',
        enablePixel: true,
        enableLinkWrapping: true,
      });
    });

    it('upserts tracked_links on create when the signature has tracked links', async () => {
      const { generateSignatureHTML } = require('../../lib/html-generator');
      (generateSignatureHTML as jest.Mock).mockReturnValueOnce({
        html: '<div>with links</div>',
        trackedLinks: [
          { shortCode: 'aaaa1111', destinationUrl: 'https://example.com', label: 'Ex' },
        ],
      });

      await useSignatureStore.getState().createSignature('With Links');

      const { supabase } = require('../../lib/supabase');
      const fromCalls = (supabase.from as jest.Mock).mock.calls.map((c: any[]) => c[0]);
      expect(fromCalls).toContain('tracked_links');
    });

    it('falls back to a local draft when remote insert fails', async () => {
      mockShouldError = true;
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      const id = await useSignatureStore.getState().createSignature('Offline Draft');

      const state = useSignatureStore.getState();
      expect(id).toBeTruthy();
      expect(state.signatures).toHaveLength(1);
      expect(state.signatures[0].id).toBe(id);
      expect(state.signatures[0].name).toBe('Offline Draft');
      expect(state.error).toBeNull();
      expect(consoleError).toHaveBeenCalledWith('[signatures] create fallback to local draft', {
        message: 'Insert error',
        code: null,
        details: null,
        hint: null,
      });

      consoleError.mockRestore();
    });
  });

  describe('setCurrentId', () => {
    it('sets currentId to the given value', () => {
      useSignatureStore.getState().setCurrentId('sig_abc');

      expect(useSignatureStore.getState().currentId).toBe('sig_abc');
    });

    it('sets currentId to null', () => {
      useSignatureStore.getState().setCurrentId('sig_abc');
      useSignatureStore.getState().setCurrentId(null);

      expect(useSignatureStore.getState().currentId).toBeNull();
    });
  });

  describe('getCurrentConfig', () => {
    it('returns null when no current signature is set', () => {
      const config = useSignatureStore.getState().getCurrentConfig();
      expect(config).toBeNull();
    });

    it('returns null when currentId does not match any signature', () => {
      useSignatureStore.getState().setCurrentId('nonexistent');
      const config = useSignatureStore.getState().getCurrentConfig();
      expect(config).toBeNull();
    });

    it('returns the config of the current signature', async () => {
      const id = await useSignatureStore.getState().createSignature('Test');
      useSignatureStore.getState().setCurrentId(id);

      const config = useSignatureStore.getState().getCurrentConfig();
      expect(config).not.toBeNull();
      expect(config!.layout).toBe('vertical');
      expect(config!.blocks).toEqual([]);
    });
  });

  describe('loadSignatures', () => {
    it('populates signatures from mock DB rows', async () => {
      // Pre-populate mock DB
      mockRows = [
        {
          id: 'sig_1',
          user_id: 'user_123',
          name: 'Work Sig',
          config: {
            layout: 'horizontal',
            blocks: [],
            styles: {
              primaryColor: '#000',
              secondaryColor: '#666',
              fontFamily: 'Arial',
              fontSize: 14,
              lineHeight: 1.4,
              linkColor: '#2563EB',
              maxWidth: 600,
            },
          },
          html: '<div>work</div>',
          version: 1,
          is_default: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ];

      await useSignatureStore.getState().loadSignatures();

      const state = useSignatureStore.getState();
      expect(state.signatures).toHaveLength(1);
      expect(state.signatures[0].id).toBe('sig_1');
      expect(state.signatures[0].name).toBe('Work Sig');
      expect(state.signatures[0].isDefault).toBe(true);
    });

    it('requires an authenticated Supabase user before querying signatures', async () => {
      mockAuthUser = null;

      await useSignatureStore.getState().loadSignatures();

      const { supabase } = require('../../lib/supabase');
      const state = useSignatureStore.getState();
      expect(supabase.auth.getUser).toHaveBeenCalledTimes(1);
      expect(state.error).toBe('Not authenticated');
      expect(state.signatures).toEqual([]);
      expect(
        (supabase.from as jest.Mock).mock.calls.map((call: [string]) => call[0])
      ).not.toContain('signatures');
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      await useSignatureStore.getState().loadSignatures();

      const state = useSignatureStore.getState();
      expect(state.error).toBe('DB error');
      consoleError.mockRestore();
    });

    it('logs structured diagnostics when the signatures query fails', async () => {
      mockShouldError = true;
      mockQueryError = {
        message: 'permission denied for table signatures',
        code: '42501',
        details: 'policy denied',
        hint: 'check RLS',
      };
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      await useSignatureStore.getState().loadSignatures();

      expect(consoleError).toHaveBeenCalledWith('[signatures] load failed', {
        message: 'permission denied for table signatures',
        code: '42501',
        details: 'policy denied',
        hint: 'check RLS',
      });
      expect(useSignatureStore.getState().error).toBe('permission denied for table signatures');

      consoleError.mockRestore();
    });

    it('falls back to the signatures edge function when org_members recursion blocks the direct query', async () => {
      mockShouldError = true;
      mockQueryError = {
        message: 'infinite recursion detected in policy for relation "org_members"',
        code: '42P17',
      };
      mockFunctionData = {
        signatures: [
          {
            id: 'sig_fn_1',
            name: 'Recovered Sig',
            config: {
              layout: 'vertical',
              blocks: [],
              styles: {
                primaryColor: '#000',
                secondaryColor: '#666',
                fontFamily: 'Arial',
                fontSize: 14,
                lineHeight: 1.4,
                linkColor: '#2563EB',
                maxWidth: 600,
              },
            },
            html: '<div>fn</div>',
            version: 3,
            is_default: false,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-02T00:00:00Z',
          },
        ],
      };
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      await useSignatureStore.getState().loadSignatures();

      const { supabase } = require('../../lib/supabase');
      expect(supabase.functions.invoke).toHaveBeenCalledWith('list-signatures');
      expect(useSignatureStore.getState().signatures).toHaveLength(1);
      expect(useSignatureStore.getState().signatures[0].id).toBe('sig_fn_1');
      expect(useSignatureStore.getState().error).toBeNull();

      consoleError.mockRestore();
    });

    it('surfaces the fallback error when the recovery edge function also fails', async () => {
      mockShouldError = true;
      mockQueryError = {
        message: 'infinite recursion detected in policy for relation "org_members"',
        code: '42P17',
      };
      mockFunctionError = { message: 'Function recovery failed' };
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      await useSignatureStore.getState().loadSignatures();

      expect(useSignatureStore.getState().error).toBe('Function recovery failed');

      consoleError.mockRestore();
    });
  });

  describe('deleteSignature', () => {
    it('removes the signature from local array', async () => {
      const id = await useSignatureStore.getState().createSignature('To Delete');
      expect(useSignatureStore.getState().signatures).toHaveLength(1);

      await useSignatureStore.getState().deleteSignature(id);

      expect(useSignatureStore.getState().signatures).toHaveLength(0);
    });

    it('clears currentId if the deleted signature was current', async () => {
      const id = await useSignatureStore.getState().createSignature('Current');
      useSignatureStore.getState().setCurrentId(id);

      await useSignatureStore.getState().deleteSignature(id);

      expect(useSignatureStore.getState().currentId).toBeNull();
    });
  });

  describe('renameSignature', () => {
    it('updates the name of the signature', async () => {
      const id = await useSignatureStore.getState().createSignature('Old Name');
      await useSignatureStore.getState().renameSignature(id, 'New Name');

      const sig = useSignatureStore.getState().signatures.find((s) => s.id === id);
      expect(sig!.name).toBe('New Name');
    });
  });

  describe('updateSignature', () => {
    it('updates config and increments version', async () => {
      const id = await useSignatureStore.getState().createSignature('Test');

      const newConfig = {
        layout: 'horizontal' as const,
        blocks: [],
        styles: {
          primaryColor: '#FF0000',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      await useSignatureStore.getState().updateSignature(id, newConfig);

      const sig = useSignatureStore.getState().signatures.find((s) => s.id === id);
      expect(sig!.config.layout).toBe('horizontal');
      expect(sig!.config.styles.primaryColor).toBe('#FF0000');
      expect(sig!.version).toBe(2);
    });

    it('inserts a version snapshot before updating', async () => {
      const id = await useSignatureStore.getState().createSignature('Versioned');

      const newConfig = {
        layout: 'horizontal' as const,
        blocks: [],
        styles: {
          primaryColor: '#FF0000',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      await useSignatureStore.getState().updateSignature(id, newConfig);

      const { supabase } = require('../../lib/supabase');
      const fromCalls = (supabase.from as jest.Mock).mock.calls.map((c: any[]) => c[0]);
      expect(fromCalls).toContain('signature_versions');
    });

    it('upserts tracked links from generated HTML', async () => {
      const { generateSignatureHTML } = require('../../lib/html-generator');
      // First call is from createSignature (default empty tracked links)
      (generateSignatureHTML as jest.Mock)
        .mockReturnValueOnce({
          html: '<div>mock signature</div>',
          trackedLinks: [],
        })
        // Second call is from updateSignature (with tracked links)
        .mockReturnValueOnce({
          html: '<div>updated</div>',
          trackedLinks: [
            { shortCode: 'abc12345', destinationUrl: 'https://example.com', label: 'Example' },
          ],
        });

      const id = await useSignatureStore.getState().createSignature('Links Test');

      const newConfig = {
        layout: 'horizontal' as const,
        blocks: [],
        styles: {
          primaryColor: '#FF0000',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      await useSignatureStore.getState().updateSignature(id, newConfig);

      const { supabase } = require('../../lib/supabase');
      const fromCalls = (supabase.from as jest.Mock).mock.calls.map((c: any[]) => c[0]);
      expect(fromCalls).toContain('tracked_links');
    });

    it('deletes stale tracked_links no longer present after update', async () => {
      const { generateSignatureHTML } = require('../../lib/html-generator');
      (generateSignatureHTML as jest.Mock)
        .mockReturnValueOnce({ html: '<div>create</div>', trackedLinks: [] })
        .mockReturnValueOnce({
          html: '<div>updated</div>',
          trackedLinks: [
            { shortCode: 'keep0001', destinationUrl: 'https://keep.com', label: 'Keep' },
          ],
        });

      const id = await useSignatureStore.getState().createSignature('Cleanup');

      const newConfig = {
        layout: 'vertical' as const,
        blocks: [],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      await useSignatureStore.getState().updateSignature(id, newConfig);

      // Cleanup must ask the DB to delete tracked_links whose short_code is NOT
      // in the current set (so keep0001 is excluded from deletion).
      expect(mockTrackedLinksDeleteNotCalls.length).toBeGreaterThan(0);
      const lastCall = mockTrackedLinksDeleteNotCalls[mockTrackedLinksDeleteNotCalls.length - 1];
      expect(lastCall.col).toBe('short_code');
      expect(lastCall.op).toBe('in');
      expect(lastCall.val).toContain('keep0001');
    });

    it('injects default tracking into an untracked config (covers AI/enrichment/template/rollback)', async () => {
      // AI save, enrichment review, template apply, and version rollback all
      // persist by passing their config straight to updateSignature. Proving the
      // funnel injects tracking proves every one of those paths is tracked.
      const id = await useSignatureStore.getState().createSignature('Funnel');

      const untracked = {
        layout: 'horizontal' as const,
        blocks: [],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      await useSignatureStore.getState().updateSignature(id, untracked);

      const sig = useSignatureStore.getState().signatures.find((s) => s.id === id);
      expect(sig!.config.tracking).toEqual({
        signatureId: id,
        workerBaseUrl: 'https://t.test.workers.dev',
        enablePixel: true,
        enableLinkWrapping: true,
      });
    });

    it('falls back to local state when remote update fails', async () => {
      const id = await useSignatureStore.getState().createSignature('Needs Local Fallback');
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

      mockShouldError = true;
      const newConfig = {
        layout: 'horizontal' as const,
        blocks: [],
        styles: {
          primaryColor: '#00AA00',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      };

      const ok = await useSignatureStore.getState().updateSignature(id, newConfig);
      const signature = useSignatureStore.getState().signatures.find((s) => s.id === id);

      expect(ok).toBe(true);
      expect(signature?.config.styles.primaryColor).toBe('#00AA00');
      expect(signature?.version).toBe(2);
      expect(useSignatureStore.getState().error).toBeNull();
      expect(consoleError).toHaveBeenCalledWith('[signatures] update fallback to local state', {
        message: 'Update error',
        code: null,
        details: null,
        hint: null,
      });

      consoleError.mockRestore();
    });
  });

  describe('setDefault', () => {
    it('sets the target signature as default and resets others', async () => {
      const id1 = await useSignatureStore.getState().createSignature('Sig 1');
      const id2 = await useSignatureStore.getState().createSignature('Sig 2');

      await useSignatureStore.getState().setDefault(id1);

      const sigs = useSignatureStore.getState().signatures;
      const sig1 = sigs.find((s) => s.id === id1);
      const sig2 = sigs.find((s) => s.id === id2);

      expect(sig1!.isDefault).toBe(true);
      expect(sig2!.isDefault).toBe(false);
    });
  });
});
