import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import SetupScreen from '../../app/setup/index';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockEnrich = jest.fn();
const mockEmitOnboardingEvent = jest.fn();

let mockEnrichmentState = {
  isLoading: false,
  error: null as string | null,
  result: null as any,
  enrich: (...args: any[]) => mockEnrich(...args),
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('../../lib/stores/enrichment', () => {
  const useEnrichmentStore = (selector?: (state: any) => unknown) =>
    selector ? selector(mockEnrichmentState) : mockEnrichmentState;
  useEnrichmentStore.getState = () => mockEnrichmentState;
  return { useEnrichmentStore };
});

jest.mock('../../lib/analytics/onboarding-events', () => ({
  emitOnboardingEvent: (...args: any[]) => mockEmitOnboardingEvent(...args),
}));

jest.mock('../../components/ui', () => {
  const { Text: RNText, TextInput } = require('react-native');
  return {
    Text: ({ children }: any) => <RNText>{children}</RNText>,
    Button: ({ label, onPress, disabled }: any) => (
      <RNText onPress={disabled ? undefined : onPress}>{label}</RNText>
    ),
    Input: ({ label, value, onChangeText, editable = true, ...props }: any) => (
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        {...props}
      />
    ),
  };
});

describe('SetupScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnrichmentState = {
      isLoading: false,
      error: null,
      result: null,
      enrich: (...args: any[]) => mockEnrich(...args),
    };
  });

  it('emits setup_start_view on render', () => {
    render(<SetupScreen />);

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_view',
      method: 'enrichment',
    });
  });

  it('emits submit + success and navigates to review on enrichment success', async () => {
    mockEnrich.mockImplementation(async () => {
      mockEnrichmentState = {
        ...mockEnrichmentState,
        result: {
          individual: { email: 'ada@example.com' },
          company: {},
        },
      };
    });

    const screen = render(<SetupScreen />);
    fireEvent.changeText(screen.getByLabelText('WORK EMAIL'), 'ada@example.com');
    fireEvent.press(screen.getByText('NEXT'));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/setup/review');
    });

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_submit',
      method: 'enrichment',
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_success',
      method: 'enrichment',
    });
  });

  it('emits failure when enrichment does not return a result', async () => {
    mockEnrich.mockImplementation(async () => {
      mockEnrichmentState = {
        ...mockEnrichmentState,
        error: 'Lookup failed',
        result: null,
      };
    });

    const screen = render(<SetupScreen />);
    fireEvent.changeText(screen.getByLabelText('WORK EMAIL'), 'ada@example.com');
    fireEvent.press(screen.getByText('NEXT'));

    await waitFor(() => {
      expect(mockPush).not.toHaveBeenCalled();
    });

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_failure',
      method: 'enrichment',
      errorCode: 'enrichment_failed',
    });
  });

  it('emits skip event when user continues manually', () => {
    const screen = render(<SetupScreen />);

    fireEvent.press(screen.getByText('SKIP — SET UP MANUALLY'));

    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/signatures');
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_skip',
      method: 'manual',
    });
  });
});
