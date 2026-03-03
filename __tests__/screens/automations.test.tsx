import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/automations', () => {
  const { create } = require('zustand');
  return {
    useAutomationStore: create(() => ({
      rules: [
        {
          id: 'rule-1',
          ruleType: 'low_ctr_alert',
          config: { ctrThreshold: 1, lookbackDays: 7, minImpressions: 100 },
          isActive: true,
          lastTriggeredAt: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'rule-2',
          ruleType: 'stale_alert',
          config: { staleDays: 90 },
          isActive: false,
          lastTriggeredAt: '2026-02-01T00:00:00Z',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadRules: jest.fn(),
      createRule: jest.fn().mockResolvedValue('new-id'),
      toggleRule: jest.fn().mockResolvedValue(undefined),
      deleteRule: jest.fn().mockResolvedValue(undefined),
      evaluateRules: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
  };
});

import AutomationsScreen from '../../app/automations/index';

describe('AutomationsScreen', () => {
  it('renders the header with Automations title', () => {
    const { getByText } = render(<AutomationsScreen />);
    expect(getByText('Automations')).toBeTruthy();
  });

  it('renders configured automation rules', () => {
    const { getByText } = render(<AutomationsScreen />);
    expect(getByText('Low CTR Alert')).toBeTruthy();
    expect(getByText('Stale Signature Alert')).toBeTruthy();
  });

  it('shows last triggered date when available', () => {
    const { getByText } = render(<AutomationsScreen />);
    expect(getByText(/Last triggered/)).toBeTruthy();
  });

  it('shows add automation chips for unconfigured rules', () => {
    const { getByText } = render(<AutomationsScreen />);
    // rule-1 is low_ctr_alert, rule-2 is stale_alert — the rest should be available
    expect(getByText('High Performer Push')).toBeTruthy();
    expect(getByText('Dead Link Detection')).toBeTruthy();
  });

  it('renders switch toggles for each rule', () => {
    const { getAllByRole } = render(<AutomationsScreen />);
    const switches = getAllByRole('switch');
    expect(switches.length).toBe(2);
  });
});
