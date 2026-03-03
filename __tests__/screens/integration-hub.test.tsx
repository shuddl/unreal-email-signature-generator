import React from 'react';
import { render } from '@testing-library/react-native';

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
      toggleIntegration: jest.fn().mockResolvedValue(undefined),
      removeIntegration: jest.fn().mockResolvedValue(undefined),
      testConnection: jest.fn().mockResolvedValue(true),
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

import IntegrationHubScreen from '../../app/integrations/index';

describe('IntegrationHubScreen', () => {
  it('renders the header with Integrations title', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('Integrations')).toBeTruthy();
  });

  it('renders connected integrations', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('HubSpot')).toBeTruthy();
    expect(getByText('Slack')).toBeTruthy();
  });

  it('shows error message for errored integration', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('Invalid webhook URL')).toBeTruthy();
  });

  it('renders available integrations section', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('Available Integrations')).toBeTruthy();
    // Salesforce and Pipedrive should be available (not connected)
    expect(getByText('Salesforce')).toBeTruthy();
    expect(getByText('Pipedrive')).toBeTruthy();
  });

  it('shows connected count', () => {
    const { getByText } = render(<IntegrationHubScreen />);
    expect(getByText('Connected (2)')).toBeTruthy();
  });
});
