import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import SetupScreen from '../../app/setup/index';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockEnrich = jest.fn();
const mockCreateSignature = jest.fn();
const mockEmitOnboardingEvent = jest.fn();

let mockEnrichmentState = {
  isLoading: false,
  error: null as string | null,
  result: null as any,
  enrich: (...args: any[]) => mockEnrich(...args),
  clear: jest.fn(),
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

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: (selector?: (state: any) => unknown) => {
    const state = {
      createSignature: (...args: any[]) => mockCreateSignature(...args),
    };
    return selector ? selector(state) : state;
  },
}));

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
    StatusBanner: ({ eyebrow, title, body }: any) => (
      <RNText>{[eyebrow, title, body].filter(Boolean).join(' ')}</RNText>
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
    mockCreateSignature.mockResolvedValue('sig_manual');
    mockEnrichmentState = {
      isLoading: false,
      error: null,
      result: null,
      enrich: (...args: any[]) => mockEnrich(...args),
      clear: jest.fn(),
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

  it('emits failure and still advances to review with a fallback payload when enrichment fails', async () => {
    mockEnrich.mockImplementation(async () => {
      mockEnrichmentState = {
        ...mockEnrichmentState,
        error: 'Lookup failed',
        result: {
          individual: {
            fullName: null,
            headshotUrl: null,
            email: 'ada@example.com',
            confidence: {},
          },
          company: {
            name: null,
            description: null,
            logoUrl: null,
            website: 'https://example.com',
            socialLinks: [],
            brandColors: { primary: null, secondary: null },
            phone: null,
            address: null,
            confidence: {},
          },
          cachedAt: new Date().toISOString(),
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
      name: 'setup_start_failure',
      method: 'enrichment',
      errorCode: 'enrichment_failed',
    });
  });

  it('creates a draft and routes into the editor when user continues manually', async () => {
    const screen = render(<SetupScreen />);

    fireEvent.press(screen.getByText('OPEN MANUAL EDITOR'));

    await waitFor(() => {
      expect(mockCreateSignature).toHaveBeenCalledWith('My Signature');
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_manual');
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_start_skip',
      method: 'manual',
    });
  });

  it('shows disabled guidance when the email is not valid yet', () => {
    const screen = render(<SetupScreen />);

    fireEvent.changeText(screen.getByLabelText('WORK EMAIL'), 'ada');

    expect(screen.getByText('Enter a valid work email to continue.')).toBeTruthy();
  });

  it('shows a manual-setup error instead of routing to signatures when draft creation fails', async () => {
    mockCreateSignature.mockRejectedValue(new Error('Insert failed'));

    const screen = render(<SetupScreen />);

    fireEvent.press(screen.getByText('OPEN MANUAL EDITOR'));

    await waitFor(() => {
      expect(screen.getByText(/We couldn't open the editor/)).toBeTruthy();
    });

    expect(mockReplace).not.toHaveBeenCalled();
  });
});
