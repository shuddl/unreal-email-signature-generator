import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();
const mockPromoteWinner = jest.fn().mockResolvedValue(undefined);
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
    {
      id: 'v-variant',
      userId: 'u-1',
      signatureId: 'sig-123',
      name: 'Variant',
      variantType: 'outbound',
      html: '<table></table>',
      ctaType: null,
      ctaLabel: null,
      ctaDestinationUrl: null,
      trackingSlug: 'variant',
      isActive: true,
      isControl: false,
      weight: 50,
      createdAt: '2026-03-02T10:00:00.000Z',
    },
  ],
  isLoading: false,
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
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
    loadVariants: jest.fn(),
  }),
}));

jest.mock('../../lib/stores/link-tracking', () => ({
  useLinkTrackingStore: () => ({
    clicks: {
      'v-control': { variantId: 'v-control', count: 38, recentClicks: [] },
      'v-variant': { variantId: 'v-variant', count: 52, recentClicks: [] },
    },
    loadClicksForVariant: jest.fn(),
  }),
}));

jest.mock('../../lib/stores/experiment-results', () => ({
  useExperimentResultsStore: () => ({
    promoteWinner: mockPromoteWinner,
  }),
}));

const ExperimentResultsScreen = require('../../app/agent/experiment-results').default;

describe('ExperimentResultsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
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
      {
        id: 'v-variant',
        userId: 'u-1',
        signatureId: 'sig-123',
        name: 'Variant',
        variantType: 'outbound',
        html: '<table></table>',
        ctaType: null,
        ctaLabel: null,
        ctaDestinationUrl: null,
        trackingSlug: 'variant',
        isActive: true,
        isControl: false,
        weight: 50,
        createdAt: '2026-03-02T10:00:00.000Z',
      },
    ];
    mockVariantState.isLoading = false;
  });

  it('renders the experiments header', async () => {
    const screen = render(<ExperimentResultsScreen />);

    await waitFor(() => expect(screen.getByText('Experiments')).toBeTruthy());
  });

  it('uses canonical experiment card and filter styling', async () => {
    const screen = render(<ExperimentResultsScreen />);

    await waitFor(() => expect(screen.getByText('Experiments')).toBeTruthy());

    const card = screen.getByTestId('experiment-results-card-sig-123');
    const filterChip = screen.getByTestId('experiment-results-filter-all');
    const cardStyle = StyleSheet.flatten(card.props.style);
    const filterStyle = StyleSheet.flatten(filterChip.props.style);

    expect(cardStyle.backgroundColor).toBe(designColors.surface);
    expect(cardStyle.borderRadius).toBe(0);
    expect(filterStyle.backgroundColor).toBe(designColors.coralMuted);
    expect(filterStyle.minHeight).toBe(44);
  });

  it('renders an actionable empty state when no experiments are available', async () => {
    mockVariantState.variants = [];

    const screen = render(<ExperimentResultsScreen />);

    await waitFor(() => expect(screen.getByText('No experiments running yet')).toBeTruthy());
    fireEvent.press(screen.getByText('Open Signature Lab'));

    expect(mockPush).toHaveBeenCalledWith('/agent/signature-lab');
  });

  it('falls back to Signature Lab when the header back action has no history', async () => {
    const screen = render(<ExperimentResultsScreen />);

    await waitFor(() => expect(screen.getByText('Experiments')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Go back'));

    expect(mockReplace).toHaveBeenCalledWith('/agent/signature-lab');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
