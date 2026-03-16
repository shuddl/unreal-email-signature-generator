import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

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

const AutomationsScreen = require('../../app/automations/index').default;

describe('AutomationsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useAutomationStore } = require('../../lib/stores/automations');
    useAutomationStore.setState({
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
    });
  });

  it('renders the header with AUTOMATIONS title', () => {
    const { getByText } = render(<AutomationsScreen />);
    // ScreenHeader renders the title prop directly — passed as "AUTOMATIONS"
    expect(getByText('AUTOMATIONS')).toBeTruthy();
  });

  it('renders configured automation rules', () => {
    const { getAllByText } = render(<AutomationsScreen />);
    // AutomationCard renders both ruleType (caption) and label (title) uppercased.
    // For 'low_ctr_alert' the caption "LOW CTR ALERT" and title "LOW CTR ALERT" are
    // identical, so multiple elements match — use getAllByText and assert at least one.
    expect(getAllByText('LOW CTR ALERT').length).toBeGreaterThan(0);
    expect(getAllByText('STALE SIGNATURE ALERT').length).toBeGreaterThan(0);
  });

  it('shows last run date when available', () => {
    const { getByText } = render(<AutomationsScreen />);
    // Screen renders "LAST RUN:" prefix for lastTriggeredAt
    expect(getByText(/LAST RUN:/)).toBeTruthy();
  });

  it('shows add automation chips for unconfigured rules', () => {
    const { getByText } = render(<AutomationsScreen />);
    // rule-1 is low_ctr_alert, rule-2 is stale_alert — the rest show as available
    // Available rule labels are rendered as ar.label.toUpperCase()
    expect(getByText('HIGH PERFORMER PUSH')).toBeTruthy();
    expect(getByText('DEAD LINK DETECTION')).toBeTruthy();
  });

  it('renders switch toggles for each rule', () => {
    const { getAllByRole } = render(<AutomationsScreen />);
    // Custom Toggle component uses accessibilityRole="switch"
    const switches = getAllByRole('switch');
    expect(switches.length).toBe(2);
  });

  it('renders a loading state when automations are fetching', () => {
    const { useAutomationStore } = require('../../lib/stores/automations');
    useAutomationStore.setState({ rules: [], isLoading: true, error: null });

    const { getByText } = render(<AutomationsScreen />);
    expect(getByText('LOADING AUTOMATIONS...')).toBeTruthy();
  });

  it('renders a retryable route-level error state when automations fail to load', () => {
    const { useAutomationStore } = require('../../lib/stores/automations');
    const loadRules = jest.fn();
    useAutomationStore.setState({ rules: [], isLoading: false, error: 'Load failed', loadRules });

    const { getByText } = render(<AutomationsScreen />);
    expect(getByText('Automations failed to load')).toBeTruthy();
    fireEvent.press(getByText('RETRY AUTOMATIONS'));

    expect(loadRules).toHaveBeenCalledTimes(2);
  });

  it('renders an actionable empty state when no rules exist', () => {
    const { useAutomationStore } = require('../../lib/stores/automations');
    const createRule = jest.fn().mockResolvedValue('new-id');
    useAutomationStore.setState({ rules: [], isLoading: false, error: null, createRule });

    const { getByText } = render(<AutomationsScreen />);
    expect(getByText('No automation rules yet')).toBeTruthy();
    fireEvent.press(getByText('ADD LOW CTR ALERT'));

    expect(createRule).toHaveBeenCalledWith({ ruleType: 'low_ctr_alert' });
  });

  it('handles add-rule failure without unhandled rejection and surfaces the store error', async () => {
    const { useAutomationStore } = require('../../lib/stores/automations');
    const createRule = jest.fn().mockImplementation(async () => {
      useAutomationStore.setState({
        error: 'new row violates row-level security policy for table "automation_rules"',
      });
      throw new Error('new row violates row-level security policy for table "automation_rules"');
    });
    useAutomationStore.setState({ rules: [], isLoading: false, error: null, createRule });

    const { getByText } = render(<AutomationsScreen />);
    fireEvent.press(getByText('ADD LOW CTR ALERT'));

    await waitFor(() => expect(createRule).toHaveBeenCalledWith({ ruleType: 'low_ctr_alert' }));
    await waitFor(() => expect(getByText('Automations failed to load')).toBeTruthy());
    expect(getByText('RETRY AUTOMATIONS')).toBeTruthy();
  });
});
