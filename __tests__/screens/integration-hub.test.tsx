// Integrations are gated behind a feature flag for v1; opt the test in.
process.env.EXPO_PUBLIC_FEATURE_CRM = 'true';
process.env.EXPO_PUBLIC_FEATURE_CALENDAR = 'true';
process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID = 'test-hubspot-client-id';
process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID = 'test-salesforce-client-id';
process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'test-google-client-id';

import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
  },
}));

jest.mock('../../lib/stores/integrations', () => {
  const { create } = require('zustand');
  return {
    useIntegrationStore: create(() => ({
      integrations: [
        {
          id: 'int-1',
          provider: 'hubspot',
          status: 'active',
          config: { apiKey: 'test', syncEvents: ['open'] },
          lastSyncAt: '2026-03-01T00:00:00Z',
          errorMessage: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'int-2',
          provider: 'slack',
          status: 'error',
          config: {
            webhookUrl: 'https://hooks.slack.com/xxx',
            channel: '#general',
            notifications: [],
          },
          lastSyncAt: null,
          errorMessage: 'Invalid webhook URL',
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
      loadIntegrations: jest.fn(),
      addIntegration: jest.fn().mockResolvedValue('new-id'),
      updateConfig: jest.fn().mockResolvedValue(undefined),
      toggleIntegration: jest.fn().mockResolvedValue(undefined),
      removeIntegration: jest.fn().mockResolvedValue(undefined),
      testConnection: jest.fn().mockResolvedValue(true),
      startOAuthFlow: jest.fn().mockReturnValue('https://oauth.example.com/authorize'),
      completeOAuthFlow: jest.fn().mockResolvedValue(undefined),
      syncEvents: jest.fn().mockResolvedValue(undefined),
      autoEnrichContact: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  Redirect: () => null,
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

const IntegrationHubScreen = require('../../app/integrations/index').default;

describe('IntegrationHubScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useIntegrationStore } = require('../../lib/stores/integrations');
    useIntegrationStore.setState({
      integrations: [
        {
          id: 'int-1',
          provider: 'hubspot',
          status: 'active',
          config: { apiKey: 'test', syncEvents: ['open'] },
          lastSyncAt: '2026-03-01T00:00:00Z',
          errorMessage: null,
          createdAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'int-2',
          provider: 'slack',
          status: 'error',
          config: {
            webhookUrl: 'https://hooks.slack.com/xxx',
            channel: '#general',
            notifications: [],
          },
          lastSyncAt: null,
          errorMessage: 'Invalid webhook URL',
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
      isLoading: false,
      error: null,
    });
  });

  it('renders the header with INTEGRATIONS title', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('INTEGRATIONS')).toBeTruthy();
  });

  it('renders connected integrations (uppercased)', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('HUBSPOT')).toBeTruthy();
    expect(getByText('SLACK')).toBeTruthy();
  });

  it('renders CONNECTED label for active integrations', () => {
    const { getAllByText } = render(<IntegrationHubScreen />);
    // Both int-1 and int-2 are in the connected list — both show CONNECTED
    const connectedLabels = getAllByText('CONNECTED');
    expect(connectedLabels.length).toBe(2);
  });

  it('renders available (unconnected) integrations', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    // Salesforce and Pipedrive are not connected, so they appear as available
    expect(getByText('SALESFORCE')).toBeTruthy();
    expect(getByText('PIPEDRIVE')).toBeTruthy();
  });

  it('renders category labels for integrations', () => {
    const { getAllByText } = render(<IntegrationHubScreen />);
    // HubSpot and Salesforce are both CRM category
    const crmLabels = getAllByText('CRM');
    expect(crmLabels.length).toBeGreaterThanOrEqual(1);
  });

  it('renders the em-dash placeholder for unconnected integrations', () => {
    const { getAllByText } = render(<IntegrationHubScreen />);
    // Available integrations show '—' instead of 'CONNECTED'
    const dashLabels = getAllByText('\u2014');
    expect(dashLabels.length).toBeGreaterThanOrEqual(1);
  });

  it('renders LinkedIn as an available enrichment provider', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    // LinkedIn is the 10th row — verify it renders
    expect(getByText('LINKEDIN')).toBeTruthy();
  });

  it('renders Google Calendar as an available calendar provider', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('GOOGLE CALENDAR')).toBeTruthy();
  });

  it('renders at least one enrichment category label', () => {
    const { getAllByText } = render(<IntegrationHubScreen />);
    // LinkedIn and Clearbit both have category 'enrichment'; at least one should render
    const enrichmentLabels = getAllByText('ENRICHMENT');
    expect(enrichmentLabels.length).toBeGreaterThanOrEqual(1);
  });

  it('renders at least one calendar category label', () => {
    const { getAllByText } = render(<IntegrationHubScreen />);
    // Google Calendar and Calendly both have category 'calendar'
    const calendarLabels = getAllByText('CALENDAR');
    expect(calendarLabels.length).toBeGreaterThanOrEqual(1);
  });

  it('renders a loading state when integrations are fetching', () => {
    const { useIntegrationStore } = require('../../lib/stores/integrations');
    useIntegrationStore.setState({ integrations: [], isLoading: true, error: null });

    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('LOADING INTEGRATIONS...')).toBeTruthy();
  });

  it('renders a retryable route-level error state when integrations fail to load', () => {
    const { useIntegrationStore } = require('../../lib/stores/integrations');
    const loadIntegrations = jest.fn();
    useIntegrationStore.setState({
      integrations: [],
      isLoading: false,
      error: 'Load failed',
      loadIntegrations,
    });

    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('Integrations failed to load')).toBeTruthy();
    fireEvent.press(getByText('RETRY INTEGRATIONS'));

    expect(loadIntegrations).toHaveBeenCalledTimes(2);
  });

  it('shows inline validation when saving an enrichment integration without an API key', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    fireEvent.press(getByText('LINKEDIN'));
    fireEvent.press(getByText('SAVE'));

    expect(getByText('API key required')).toBeTruthy();
    expect(getByText('Enter your LinkedIn API key to continue.')).toBeTruthy();
  });
});
