// ─── Mock Supabase ──────────────────────────────────────────────────────────
//
// jest.mock is hoisted above imports, so we define the mock inline.
// We use module-level variables (via global) to control mock behavior per test.

let mockRows: any[] = [];
let mockShouldError = false;

jest.mock('../../lib/supabase', () => {
  // This factory runs once at module load. We return a mock `supabase` object
  // whose `from` method produces chainable query builders.
  return {
    supabase: {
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
          };
        }
        return {
          select: jest.fn().mockReturnValue({
            order: jest.fn().mockImplementation(() => {
              if (mockShouldError) {
                return Promise.resolve({ data: null, error: { message: 'DB error' } });
              }
              return Promise.resolve({ data: [...mockRows], error: null });
            }),
          }),
          insert: jest.fn().mockImplementation((row: any) => {
            const newRow = {
              id: `sig_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
              user_id: 'user_123',
              name: row.name ?? 'Untitled Signature',
              config: row.config,
              html: row.html ?? null,
              version: 1,
              is_default: row.is_default ?? false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            };
            mockRows.push(newRow);
            return {
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockImplementation(() => {
                  if (mockShouldError) {
                    return Promise.resolve({ data: null, error: { message: 'Insert error' } });
                  }
                  return Promise.resolve({ data: newRow, error: null });
                }),
              }),
            };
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

// ─── Import after mocks ────────────────────────────────────────────────────

import { useSignatureStore } from '../../lib/stores/signatures';

// ─── Reset state between tests ─────────────────────────────────────────────

beforeEach(() => {
  mockRows = [];
  mockShouldError = false;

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

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useSignatureStore.getState().loadSignatures();

      const state = useSignatureStore.getState();
      expect(state.error).toBe('DB error');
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
