import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import SetupReviewScreen from '../../app/setup/review';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  Redirect: ({ href }: { href: string }) => `redirect:${href}`,
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

const enrichmentResult = {
  individual: {
    fullName: 'Ada Lovelace',
    headshotUrl: null,
    email: 'ada@example.com',
    confidence: {},
  },
  company: {
    name: 'Analytical Engine Co',
    description: 'Compute with confidence',
    logoUrl: null,
    website: 'https://example.com',
    socialLinks: [],
    brandColors: { primary: '#112233', secondary: '#ffffff' },
    phone: null,
    address: null,
    confidence: {},
  },
  cachedAt: '2026-03-12T00:00:00.000Z',
};
let mockEnrichmentResult: any = enrichmentResult;
let mockEnrichmentError: string | null = null;
let mockSignatures: { id: string; name: string }[] = [];
let mockSignatureError: string | null = null;
const mockLoadSignatures = jest.fn();

const getMockSignatureState = () => ({
  signatures: mockSignatures,
  error: mockSignatureError,
  loadSignatures: mockLoadSignatures,
  createSignature: mockCreateSignature,
  updateSignature: mockUpdateSignature,
  updateSignatureOrThrow: mockUpdateSignatureOrThrow,
});

jest.mock('../../lib/stores/enrichment', () => ({
  useEnrichmentStore: (selector: (state: any) => unknown) =>
    selector({ result: mockEnrichmentResult, error: mockEnrichmentError }),
}));

const mockCreateSignature = jest.fn();
const mockUpdateSignature = jest.fn();
const mockUpdateSignatureOrThrow = jest.fn();
const mockEmitOnboardingEvent = jest.fn();

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: Object.assign(
    () => getMockSignatureState(),
    {
      getState: () => getMockSignatureState(),
    }
  ),
}));

jest.mock('../../lib/analytics/onboarding-events', () => ({
  emitOnboardingEvent: (...args: any[]) => mockEmitOnboardingEvent(...args),
}));

jest.mock('../../lib/enrichment/build-signature', () => ({
  buildSignatureFromEnrichment: jest.fn(() => ({
    layout: 'vertical',
    blocks: [],
    styles: {
      primaryColor: '#0A1628',
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  })),
}));

jest.mock('../../components/ui', () => {
  const { Text: RNText, View } = require('react-native');
  return {
    Text: ({ children }: any) => <RNText>{children}</RNText>,
    Button: ({ label, onPress, disabled }: any) => (
      <RNText onPress={disabled ? undefined : onPress}>{label}</RNText>
    ),
    StatusBanner: ({ eyebrow, title, body }: any) => (
      <View>
        {eyebrow ? <RNText>{eyebrow}</RNText> : null}
        <RNText>{title}</RNText>
        {body ? <RNText>{body}</RNText> : null}
      </View>
    ),
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    ListItem: ({ title, rightText }: any) => (
      <RNText>
        {title}:{rightText}
      </RNText>
    ),
    Divider: () => <View />,
  };
});

describe('SetupReviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnrichmentResult = enrichmentResult;
    mockEnrichmentError = null;
    mockSignatures = [];
    mockSignatureError = null;
  });

  it('redirects to setup when enrichment result is missing', () => {
    mockEnrichmentResult = null;
    const screen = render(<SetupReviewScreen />);
    expect(screen.toJSON()).toBe('redirect:/setup');
  });

  it('navigates only after create + update both succeed', async () => {
    mockCreateSignature.mockResolvedValue('sig_123');
    mockUpdateSignatureOrThrow.mockResolvedValue(undefined);

    const screen = render(<SetupReviewScreen />);
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_review_view',
      method: 'enrichment',
    });
    fireEvent.press(screen.getByText('CONFIRM SETUP'));

    await waitFor(() => {
      expect(mockCreateSignature).toHaveBeenCalledTimes(1);
      expect(mockUpdateSignatureOrThrow).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_123');
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_review_submit',
      method: 'enrichment',
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_review_success',
      method: 'enrichment',
    });
  });

  it('shows an actionable error and avoids navigation when update fails, then retries without re-creating', async () => {
    mockCreateSignature.mockResolvedValue('sig_partial');
    mockUpdateSignatureOrThrow
      .mockRejectedValueOnce(new Error('Update failed'))
      .mockResolvedValueOnce(undefined);

    const screen = render(<SetupReviewScreen />);

    fireEvent.press(screen.getByText('CONFIRM SETUP'));

    await waitFor(() => {
      expect(mockReplace).not.toHaveBeenCalled();
      expect(screen.getByText("We couldn't finish setup")).toBeTruthy();
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'setup_review_failure',
      method: 'enrichment',
      errorCode: 'update_failed_after_create',
    });

    fireEvent.press(screen.getByText('CONFIRM SETUP'));

    await waitFor(() => {
      expect(mockCreateSignature).toHaveBeenCalledTimes(1);
      expect(mockUpdateSignatureOrThrow).toHaveBeenCalledTimes(2);
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_partial');
    });
  });

  it('prevents duplicate submission taps while a request is in flight', async () => {
    let resolveCreate: (value: string) => void = () => undefined;
    const createPromise = new Promise<string>((resolve) => {
      resolveCreate = resolve;
    });

    mockCreateSignature.mockReturnValue(createPromise);
    mockUpdateSignatureOrThrow.mockResolvedValue(undefined);

    const screen = render(<SetupReviewScreen />);

    fireEvent.press(screen.getByText('CONFIRM SETUP'));

    await waitFor(() => {
      expect(screen.getByText('CONFIRMING SETUP...')).toBeTruthy();
    });

    fireEvent.press(screen.getByText('CONFIRMING SETUP...'));

    expect(mockCreateSignature).toHaveBeenCalledTimes(1);

    resolveCreate('sig_999');

    await waitFor(() => {
      expect(mockUpdateSignatureOrThrow).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_999');
    });
  });

  it('shows a degraded-mode banner when enrichment failed upstream', () => {
    mockEnrichmentError = 'Lookup failed';

    const screen = render(<SetupReviewScreen />);

    expect(screen.getByText('Limited setup data')).toBeTruthy();
    expect(
      screen.getByText(/We couldn't verify company details from your email/)
    ).toBeTruthy();
  });

  it('opens a blank editor when the user chooses the manual path', async () => {
    mockCreateSignature.mockResolvedValue('sig_manual');

    const screen = render(<SetupReviewScreen />);

    fireEvent.press(screen.getByText('OPEN BLANK EDITOR'));

    await waitFor(() => {
      expect(mockCreateSignature).toHaveBeenCalledWith('My Signature');
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_manual');
    });
  });

  it('reopens the existing signature editor when blank draft creation is blocked by plan limits', async () => {
    mockCreateSignature.mockResolvedValue('');
    mockSignatureError =
      'plan_limit_exceeded: Free plan allows 1 signature. Upgrade to Pro for unlimited signatures.';
    mockSignatures = [{ id: 'sig_existing', name: 'Existing Signature' }];

    const screen = render(<SetupReviewScreen />);

    fireEvent.press(screen.getByText('OPEN CURRENT SIGNATURE'));

    await waitFor(() => {
      expect(mockCreateSignature).toHaveBeenCalledWith('My Signature');
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig_existing');
    });
  });
});
