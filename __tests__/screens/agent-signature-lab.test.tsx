import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockLoadVariants = jest.fn();
const mockToggleVariant = jest.fn().mockResolvedValue(undefined);
const mockDeleteVariant = jest.fn().mockResolvedValue(undefined);
const mockLoadClicksForVariant = jest.fn().mockResolvedValue(undefined);
const mockVariantState = {
  variants: [
    {
      id: 'v-control',
      userId: 'u-1',
      signatureId: 'sig-123',
      name: 'Control',
      variantType: 'outbound',
      html: '<table></table>',
      ctaType: null,
      ctaLabel: null,
      ctaDestinationUrl: null,
      trackingSlug: 'control',
      isActive: true,
      isControl: true,
      weight: 50,
      createdAt: '2026-03-01T10:00:00.000Z',
    },
  ] as any[],
  isLoading: false,
  error: null as string | null,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

jest.mock('../../lib/stores/signature-variants', () => ({
  useSignatureVariantsStore: () => ({
    variants: mockVariantState.variants,
    isLoading: mockVariantState.isLoading,
    error: mockVariantState.error,
    loadVariants: mockLoadVariants,
    toggleVariant: mockToggleVariant,
    deleteVariant: mockDeleteVariant,
  }),
}));

jest.mock('../../lib/stores/link-tracking', () => ({
  useLinkTrackingStore: () => ({
    clicks: {},
    loadClicksForVariant: mockLoadClicksForVariant,
  }),
}));

jest.mock('../../components/ui', () => {
  const { Text: RNText, View } = require('react-native');
  return {
    Text: ({ children, ...props }: any) => <RNText {...props}>{children}</RNText>,
    ScreenHeader: ({ title }: any) => <RNText>{title}</RNText>,
    Card: ({ children, ...props }: any) => <View {...props}>{children}</View>,
    Stat: ({ value, label }: any) => <RNText>{`${value} ${label}`}</RNText>,
    Button: ({ label, onPress }: any) => <RNText onPress={onPress}>{label}</RNText>,
    Divider: () => null,
  };
});

const SignatureLabScreen = require('../../app/agent/signature-lab').default;

describe('SignatureLabScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVariantState.variants = [
      {
        id: 'v-control',
        userId: 'u-1',
        signatureId: 'sig-123',
        name: 'Control',
        variantType: 'outbound',
        html: '<table></table>',
        ctaType: null,
        ctaLabel: null,
        ctaDestinationUrl: null,
        trackingSlug: 'control',
        isActive: true,
        isControl: true,
        weight: 50,
        createdAt: '2026-03-01T10:00:00.000Z',
      },
    ];
    mockVariantState.isLoading = false;
    mockVariantState.error = null;
  });

  it('renders the lab header', async () => {
    const screen = render(<SignatureLabScreen />);

    await waitFor(() => expect(screen.getByText('LAB')).toBeTruthy());
  });

  it('renders an actionable empty state when no variants exist', async () => {
    mockVariantState.variants = [];

    const screen = render(<SignatureLabScreen />);

    await waitFor(() => expect(screen.getByText('No signature variants yet')).toBeTruthy());
    fireEvent.press(screen.getByText('Open dashboard'));

    expect(mockPush).toHaveBeenCalledWith('/agent/dashboard');
  });

  it('renders a retryable route-level error state when lab loading fails', async () => {
    mockVariantState.variants = [];
    mockVariantState.error = 'Load failed';

    const screen = render(<SignatureLabScreen />);

    await waitFor(() => expect(screen.getByText('Signature Lab failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('Retry lab'));

    expect(mockLoadVariants).toHaveBeenCalledTimes(2);
    expect(mockLoadVariants).toHaveBeenNthCalledWith(1, '');
    expect(mockLoadVariants).toHaveBeenNthCalledWith(2, '');
  });
});
