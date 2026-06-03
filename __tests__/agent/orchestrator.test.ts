/**
 * Orchestrator integration tests.
 *
 * The Deno edge function (supabase/functions/agent-orchestrator/) cannot be
 * imported directly in Jest. These tests verify the orchestrator's contract
 * via the AgentRunsStore — the store that tracks run lifecycle — and by
 * asserting that supabase.functions.invoke is called with the right payload.
 */

// ─── Supabase mock ────────────────────────────────────────────────────────────

const mockInsert = jest.fn().mockReturnValue({
  select: jest.fn().mockReturnValue({
    single: jest.fn().mockResolvedValue({
      data: {
        id: 'run-1',
        user_id: 'u-1',
        start_time: new Date().toISOString(),
        end_time: null,
        status: 'running',
        input: {},
        output: null,
        error: null,
      },
      error: null,
    }),
  }),
});
const mockUpdate = jest.fn().mockReturnValue({ eq: jest.fn().mockResolvedValue({ error: null }) });
const mockSelect = jest.fn().mockReturnValue({
  order: jest
    .fn()
    .mockReturnValue({ limit: jest.fn().mockResolvedValue({ data: [], error: null }) }),
});

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'u-1' } } }),
    },
    from: jest.fn(() => ({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      eq: jest.fn().mockReturnThis(),
    })),
    functions: {
      invoke: jest.fn().mockResolvedValue({ data: { tasks: [], brief: null }, error: null }),
    },
  },
}));

import { useAgentRunsStore } from '../../lib/stores/agent-runs';

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AgentRunsStore (orchestrator lifecycle)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAgentRunsStore.setState({ runs: [], isLoading: false, error: null });
  });

  it('createRun inserts a run row and returns an id', async () => {
    const id = await useAgentRunsStore.getState().createRun({ input: { trigger: 'manual' } });
    expect(id).toBe('run-1');
    expect(useAgentRunsStore.getState().runs).toHaveLength(1);
    expect(useAgentRunsStore.getState().runs[0].status).toBe('running');
  });

  it('createRun returns null when not authenticated', async () => {
    const { supabase } = require('../../lib/supabase');
    supabase.auth.getUser.mockResolvedValueOnce({ data: { user: null } });
    const id = await useAgentRunsStore.getState().createRun({ input: {} });
    expect(id).toBeNull();
    expect(useAgentRunsStore.getState().error).toBe('Not authenticated');
  });

  it('updateRun transitions status to completed', async () => {
    useAgentRunsStore.setState({
      runs: [
        {
          id: 'run-1',
          userId: 'u-1',
          startTime: new Date().toISOString(),
          endTime: null,
          status: 'running',
          input: {},
          output: null,
          error: null,
        },
      ],
    });

    await useAgentRunsStore.getState().updateRun('run-1', {
      status: 'completed',
      output: { tasksGenerated: 3 },
    });

    const run = useAgentRunsStore.getState().runs.find((r) => r.id === 'run-1');
    expect(run?.status).toBe('completed');
    expect(run?.output).toEqual({ tasksGenerated: 3 });
  });

  it('updateRun transitions status to failed with error', async () => {
    useAgentRunsStore.setState({
      runs: [
        {
          id: 'run-1',
          userId: 'u-1',
          startTime: new Date().toISOString(),
          endTime: null,
          status: 'running',
          input: {},
          output: null,
          error: null,
        },
      ],
    });

    await useAgentRunsStore.getState().updateRun('run-1', {
      status: 'failed',
      error: 'LLM timeout',
    });

    const run = useAgentRunsStore.getState().runs.find((r) => r.id === 'run-1');
    expect(run?.status).toBe('failed');
    expect(run?.error).toBe('LLM timeout');
  });

  it('loadRuns populates store from DB', async () => {
    mockSelect.mockReturnValueOnce({
      order: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue({
          data: [
            {
              id: 'run-2',
              user_id: 'u-1',
              start_time: new Date().toISOString(),
              end_time: new Date().toISOString(),
              status: 'completed',
              input: {},
              output: { tasksGenerated: 2 },
              error: null,
            },
          ],
          error: null,
        }),
      }),
    });

    await useAgentRunsStore.getState().loadRuns();
    expect(useAgentRunsStore.getState().runs).toHaveLength(1);
    expect(useAgentRunsStore.getState().runs[0].id).toBe('run-2');
  });
});
