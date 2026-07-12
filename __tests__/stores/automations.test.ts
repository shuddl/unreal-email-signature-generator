import { useAutomationStore } from '../../lib/stores/automations';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn(),
    },
    from: jest.fn(),
    functions: { invoke: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockInvoke = supabase.functions.invoke as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

beforeEach(() => {
  useAutomationStore.setState({
    rules: [],
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
  mockGetUser.mockResolvedValue({
    data: { user: { id: 'user-123' } },
    error: null,
  });
});

const sampleRow = {
  id: 'rule-1',
  rule_type: 'low_ctr_alert',
  config: { ctrThreshold: 1, lookbackDays: 7, minImpressions: 100 },
  is_active: true,
  last_triggered_at: null,
  created_at: '2026-01-01T00:00:00Z',
};

describe('AutomationStore', () => {
  describe('loadRules', () => {
    it('fetches rules and maps to records', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [sampleRow], error: null }),
        }),
      });

      await useAutomationStore.getState().loadRules();

      const { rules, isLoading, error } = useAutomationStore.getState();
      expect(rules).toHaveLength(1);
      expect(rules[0].id).toBe('rule-1');
      expect(rules[0].ruleType).toBe('low_ctr_alert');
      expect(rules[0].isActive).toBe(true);
      expect(isLoading).toBe(false);
      expect(error).toBeNull();
    });

    it('sets error on failure', async () => {
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: null, error: { message: 'DB error' } }),
        }),
      });

      await useAutomationStore.getState().loadRules();

      expect(useAutomationStore.getState().error).toBe('DB error');
      expect(useAutomationStore.getState().isLoading).toBe(false);
    });
  });

  describe('createRule', () => {
    it('creates rule with merged config and adds to state', async () => {
      mockFrom.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: sampleRow, error: null }),
          }),
        }),
      });

      const id = await useAutomationStore
        .getState()
        .createRule({ ruleType: 'low_ctr_alert', config: { ctrThreshold: 2 } });

      expect(id).toBe('rule-1');
      expect(useAutomationStore.getState().rules).toHaveLength(1);
    });

    it('sets error and resolves null on create failure', async () => {
      mockFrom.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest
              .fn()
              .mockResolvedValue({ data: null, error: { message: 'Insert failed' } }),
          }),
        }),
      });

      await expect(
        useAutomationStore.getState().createRule({ ruleType: 'stale_alert' })
      ).resolves.toBeNull();
      expect(useAutomationStore.getState().error).toBe('Insert failed');
    });

    it('stamps the authenticated user id on insert so automation_rules RLS permits the row', async () => {
      const insert = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: sampleRow, error: null }),
        }),
      });
      mockFrom.mockReturnValue({ insert });

      await useAutomationStore
        .getState()
        .createRule({ ruleType: 'low_ctr_alert', config: { ctrThreshold: 2 } });

      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-123',
          rule_type: 'low_ctr_alert',
        })
      );
    });
  });

  describe('toggleRule', () => {
    it('toggles rule active state', async () => {
      useAutomationStore.setState({
        rules: [
          {
            id: 'rule-1',
            ruleType: 'low_ctr_alert',
            config: {},
            isActive: true,
            lastTriggeredAt: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useAutomationStore.getState().toggleRule('rule-1', false);

      expect(useAutomationStore.getState().rules[0].isActive).toBe(false);
    });
  });

  describe('deleteRule', () => {
    it('removes rule from state', async () => {
      useAutomationStore.setState({
        rules: [
          {
            id: 'rule-1',
            ruleType: 'low_ctr_alert',
            config: {},
            isActive: true,
            lastTriggeredAt: null,
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      });

      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useAutomationStore.getState().deleteRule('rule-1');

      expect(useAutomationStore.getState().rules).toHaveLength(0);
    });
  });

  describe('evaluateRules', () => {
    it('calls evaluate-automations edge function', async () => {
      mockInvoke.mockResolvedValue({ error: null });

      await useAutomationStore.getState().evaluateRules();

      expect(mockInvoke).toHaveBeenCalledWith('evaluate-automations');
      expect(useAutomationStore.getState().error).toBeNull();
    });

    it('sets error on evaluation failure', async () => {
      mockInvoke.mockResolvedValue({ error: { message: 'Edge function error' } });

      await useAutomationStore.getState().evaluateRules();

      expect(useAutomationStore.getState().error).toBe('Edge function error');
    });
  });
});
