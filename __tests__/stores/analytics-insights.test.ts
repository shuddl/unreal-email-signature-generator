// Tests for the analytics insights store.
// Covers: generateInsights (happy path, partial data, auth failure, edge function error),
//         markAsRead, clearInsights, and initial state.

const MOCK_INSIGHTS = [
  {
    id: 'ins_1',
    type: 'win' as const,
    title: 'Click trend is positive',
    description: 'Your clicks grew 22% in the second half of the period.',
    priority: 8,
    suggestedAction: 'Double down on your top banner',
  },
  {
    id: 'ins_2',
    type: 'warning' as const,
    title: 'Outlook accounts for 45% of opens',
    description: 'High Outlook usage may cause rendering issues with HTML-heavy signatures.',
    priority: 7,
    suggestedAction: 'Test a plain-text signature variant',
  },
  {
    id: 'ins_3',
    type: 'opportunity' as const,
    title: 'Mobile opens at 62%',
    description:
      'Most readers view on mobile. Ensure your signature renders well on small screens.',
    priority: 5,
    suggestedAction: null,
  },
];

let mockShouldError = false;
let mockNotAuthenticated = false;
let mockFnError = false;

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockImplementation(() => {
        if (mockNotAuthenticated) {
          return Promise.resolve({ data: { session: null } });
        }
        return Promise.resolve({
          data: { session: { access_token: 'test-token' } },
        });
      }),
    },
    functions: {
      invoke: jest.fn().mockImplementation((fnName: string) => {
        if (fnName === 'generate-analytics-insights') {
          if (mockShouldError) {
            return Promise.resolve({ data: null, error: { message: 'AI service unavailable' } });
          }
          if (mockFnError) {
            return Promise.resolve({ data: null, error: { message: 'Function error' } });
          }
          return Promise.resolve({
            data: { insights: MOCK_INSIGHTS },
            error: null,
          });
        }
        return Promise.resolve({ data: null, error: null });
      }),
    },
  },
}));

import { useAnalyticsInsightsStore } from '../../lib/stores/analytics-insights';

function resetStore() {
  useAnalyticsInsightsStore.setState({
    insights: [],
    isLoading: false,
    error: null,
    lastGeneratedAt: null,
  });
}

beforeEach(() => {
  mockShouldError = false;
  mockNotAuthenticated = false;
  mockFnError = false;
  resetStore();
  jest.clearAllMocks();
});

describe('analytics insights store', () => {
  describe('initial state', () => {
    it('has empty insights array', () => {
      expect(useAnalyticsInsightsStore.getState().insights).toEqual([]);
    });

    it('has isLoading false', () => {
      expect(useAnalyticsInsightsStore.getState().isLoading).toBe(false);
    });

    it('has null lastGeneratedAt', () => {
      expect(useAnalyticsInsightsStore.getState().lastGeneratedAt).toBeNull();
    });

    it('has null error', () => {
      expect(useAnalyticsInsightsStore.getState().error).toBeNull();
    });
  });

  describe('generateInsights', () => {
    it('populates insights from edge function response', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      const state = useAnalyticsInsightsStore.getState();
      expect(state.insights).toHaveLength(3);
      expect(state.insights[0].id).toBe('ins_1');
      expect(state.insights[0].type).toBe('win');
      expect(state.insights[0].title).toBe('Click trend is positive');
    });

    it('adds createdAt timestamp to each insight', async () => {
      const before = new Date().toISOString();
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      const after = new Date().toISOString();

      const state = useAnalyticsInsightsStore.getState();
      for (const ins of state.insights) {
        expect(ins.createdAt >= before).toBe(true);
        expect(ins.createdAt <= after).toBe(true);
      }
    });

    it('marks all newly generated insights as unread', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      const state = useAnalyticsInsightsStore.getState();
      for (const ins of state.insights) {
        expect(ins.isRead).toBe(false);
      }
    });

    it('sets lastGeneratedAt after successful generation', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('7d');

      const state = useAnalyticsInsightsStore.getState();
      expect(state.lastGeneratedAt).not.toBeNull();
      expect(typeof state.lastGeneratedAt).toBe('string');
    });

    it('sets isLoading false after completion', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      expect(useAnalyticsInsightsStore.getState().isLoading).toBe(false);
    });

    it('replaces previous insights on re-generation', async () => {
      // First generation
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      expect(useAnalyticsInsightsStore.getState().insights).toHaveLength(3);

      // Second generation — should replace, not append
      await useAnalyticsInsightsStore.getState().generateInsights('7d');
      expect(useAnalyticsInsightsStore.getState().insights).toHaveLength(3);
    });

    it('sets error and clears insights on edge function failure', async () => {
      mockShouldError = true;

      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      const state = useAnalyticsInsightsStore.getState();
      expect(state.insights).toHaveLength(0);
      expect(state.error).toBe('AI service unavailable');
      expect(state.isLoading).toBe(false);
    });

    it('sets auth error when session is absent', async () => {
      mockNotAuthenticated = true;

      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      const state = useAnalyticsInsightsStore.getState();
      expect(state.insights).toHaveLength(0);
      expect(state.error).toBe('Not authenticated');
      expect(state.isLoading).toBe(false);
    });

    it('passes correct period to the edge function', async () => {
      const { supabase } = require('../../lib/supabase');
      await useAnalyticsInsightsStore.getState().generateInsights('7d');

      expect(supabase.functions.invoke).toHaveBeenCalledWith(
        'generate-analytics-insights',
        expect.objectContaining({ body: { period: '7d' } })
      );
    });
  });

  describe('markAsRead', () => {
    it('marks the specified insight as read', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      useAnalyticsInsightsStore.getState().markAsRead('ins_1');

      const state = useAnalyticsInsightsStore.getState();
      const ins1 = state.insights.find((i) => i.id === 'ins_1');
      expect(ins1?.isRead).toBe(true);
    });

    it('does not mark other insights as read', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');

      useAnalyticsInsightsStore.getState().markAsRead('ins_1');

      const state = useAnalyticsInsightsStore.getState();
      const ins2 = state.insights.find((i) => i.id === 'ins_2');
      const ins3 = state.insights.find((i) => i.id === 'ins_3');
      expect(ins2?.isRead).toBe(false);
      expect(ins3?.isRead).toBe(false);
    });

    it('is a no-op for an unknown id', () => {
      useAnalyticsInsightsStore.setState({
        insights: [
          {
            id: 'ins_1',
            type: 'win',
            title: 'A',
            description: 'B',
            priority: 5,
            createdAt: new Date().toISOString(),
            isRead: false,
          },
        ],
      });

      // Should not throw
      expect(() => {
        useAnalyticsInsightsStore.getState().markAsRead('nonexistent-id');
      }).not.toThrow();

      expect(useAnalyticsInsightsStore.getState().insights[0].isRead).toBe(false);
    });
  });

  describe('clearInsights', () => {
    it('empties the insights array', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      expect(useAnalyticsInsightsStore.getState().insights).toHaveLength(3);

      useAnalyticsInsightsStore.getState().clearInsights();
      expect(useAnalyticsInsightsStore.getState().insights).toHaveLength(0);
    });

    it('resets lastGeneratedAt to null', async () => {
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      expect(useAnalyticsInsightsStore.getState().lastGeneratedAt).not.toBeNull();

      useAnalyticsInsightsStore.getState().clearInsights();
      expect(useAnalyticsInsightsStore.getState().lastGeneratedAt).toBeNull();
    });

    it('clears any existing error', async () => {
      mockShouldError = true;
      await useAnalyticsInsightsStore.getState().generateInsights('30d');
      expect(useAnalyticsInsightsStore.getState().error).not.toBeNull();

      useAnalyticsInsightsStore.getState().clearInsights();
      expect(useAnalyticsInsightsStore.getState().error).toBeNull();
    });
  });
});
