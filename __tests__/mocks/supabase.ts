// __tests__/mocks/supabase.ts

type MockResponse = { data?: any; error?: any };

/**
 * Create a chainable Supabase query mock.
 * Usage: createQueryMock({ data: [{ id: '1' }], error: null })
 */
export function createQueryMock(response: MockResponse) {
  const chain: Record<string, jest.Mock> = {};

  // Terminal methods that return the chain (but chain is thenable so await resolves)
  ['select', 'insert', 'update', 'upsert', 'delete'].forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  // Chainable filter/modifier methods
  [
    'eq',
    'neq',
    'gt',
    'lt',
    'gte',
    'lte',
    'in',
    'is',
    'like',
    'ilike',
    'order',
    'limit',
    'range',
    'single',
    'maybeSingle',
    'throwOnError',
  ].forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  // Make chain thenable (awaitable)
  (chain as any).then = (resolve: any) => resolve(response);

  return chain;
}

/**
 * Create a supabase mock where specific tables return specific responses.
 * Usage: createSupabaseMock({ signatures: { data: [sig1], error: null } })
 */
export function createSupabaseMock(
  tableResponses: Record<string, MockResponse> = {},
  defaultResponse: MockResponse = { data: [], error: null }
) {
  return {
    supabase: {
      from: jest.fn((table: string) => {
        const response = tableResponses[table] ?? defaultResponse;
        return createQueryMock(response);
      }),
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
          error: null,
        }),
        signOut: jest.fn().mockResolvedValue({ error: null }),
      },
    },
  };
}
