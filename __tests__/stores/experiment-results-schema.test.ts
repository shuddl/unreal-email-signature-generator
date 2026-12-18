/**
 * experiment_results schema contract.
 *
 * The table has no created_at column (its timestamp is evaluated_at) and
 * user_id is NOT NULL. The store ordered by created_at, so every load
 * failed with "column experiment_results.created_at does not exist", and
 * it inserted user_id: null when signed out.
 */

import { useExperimentResultsStore } from '../../lib/stores/experiment-results';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  useExperimentResultsStore.setState({ results: [], isLoading: false, error: null });
});

describe('experiment results store ↔ schema', () => {
  it('orders by evaluated_at, the column that exists', async () => {
    const order = jest.fn().mockResolvedValue({
      data: [
        {
          id: 'r1',
          user_id: 'u1',
          experiment_type: 'signature',
          experiment_id: 'sig-1',
          control_variant_id: 'v1',
          winner_variant_id: null,
          control_ctr: 0.02,
          variant_ctr: 0.03,
          uplift: 0.5,
          is_significant: false,
          sample_size: 400,
          evaluated_at: '2026-11-01T00:00:00Z',
          status: 'inconclusive',
        },
      ],
      error: null,
    });
    const chain: Record<string, jest.Mock> = {};
    chain.select = jest.fn().mockReturnValue(chain);
    chain.eq = jest.fn().mockReturnValue(chain);
    chain.order = order;
    mockFrom.mockReturnValue(chain);

    await useExperimentResultsStore.getState().loadResults();

    expect(mockFrom).toHaveBeenCalledWith('experiment_results');
    expect(order).toHaveBeenCalledWith('evaluated_at', { ascending: false });
    const [result] = useExperimentResultsStore.getState().results;
    expect(result.createdAt).toBe('2026-11-01T00:00:00Z');
    expect(useExperimentResultsStore.getState().error).toBeNull();
  });

  it('does not insert a result with a null owner when signed out', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    await useExperimentResultsStore.getState().saveResult({
      experimentType: 'signature',
      experimentId: 'sig-1',
      controlVariantId: 'v1',
      winnerVariantId: null,
      controlCtr: 0.02,
      variantCtr: 0.03,
      uplift: 0.5,
      isSignificant: false,
      sampleSize: 400,
      evaluatedAt: '2026-11-01T00:00:00Z',
      status: 'inconclusive',
    });

    expect(mockFrom).not.toHaveBeenCalled();
    expect(useExperimentResultsStore.getState().error).toBe('Not authenticated');
  });
});
