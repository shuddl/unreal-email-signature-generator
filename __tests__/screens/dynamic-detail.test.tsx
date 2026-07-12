import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();
const mockLoadSignatures = jest.fn();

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

jest.mock('../../lib/stores/dynamic-blocks', () => {
  const { create } = require('zustand');
  return {
    useDynamicBlockStore: create(() => ({
      blocks: [
        {
          id: 'db-1',
          userId: 'u1',
          signatureId: null,
          blockType: 'qr_code',
          config: { data: 'https://example.com', qrType: 'url', size: 200 },
          cacheTtl: 300,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      deleteBlock: jest.fn().mockResolvedValue(undefined),
      assignToSignature: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [{ id: 'sig-1', name: 'Work Sig' }],
      loadSignatures: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
  useLocalSearchParams: () => ({ id: 'db-1' }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

const DynamicDetailScreen = require('../../app/dynamic/[id]').default;

describe('Dynamic Block Detail Screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
    const { useSignatureStore } = require('../../lib/stores/signatures');
    useSignatureStore.setState({
      signatures: [{ id: 'sig-1', name: 'Work Sig' }],
      loadSignatures: mockLoadSignatures,
    });
  });

  it('renders block type chip', () => {
    // typeLabel is "QR Code", rendered as .toUpperCase() → "QR CODE"
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText(/qr code/i)).toBeTruthy();
  });

  it('renders data from config', () => {
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText('https://example.com')).toBeTruthy();
  });

  it('renders delete button', () => {
    // Button label "DELETE BLOCK" is uppercased; /delete/i regex matches
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText(/delete/i)).toBeTruthy();
  });

  it('renders edit button', () => {
    // Button component uppercases label "EDIT BLOCK" → "EDIT BLOCK"
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText('EDIT BLOCK')).toBeTruthy();
  });

  it('renders assign button when not linked', () => {
    // Pressable renders Text content 'ASSIGN TO SIGNATURE' directly
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText('ASSIGN TO SIGNATURE')).toBeTruthy();
  });

  it('shows a recoverable route state for a missing block', () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({ blocks: [] });
    const { getByText } = render(<DynamicDetailScreen />);
    expect(getByText('Dynamic block not found')).toBeTruthy();

    fireEvent.press(getByText('BACK TO BLOCKS'));

    expect(mockReplace).toHaveBeenCalledWith('/dynamic');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows an actionable empty assign state when no signatures exist', () => {
    const { useDynamicBlockStore } = require('../../lib/stores/dynamic-blocks');
    useDynamicBlockStore.setState({
      blocks: [
        {
          id: 'db-1',
          userId: 'u1',
          signatureId: null,
          blockType: 'qr_code',
          config: { data: 'https://example.com', qrType: 'url', size: 200 },
          cacheTtl: 300,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
    });

    const { useSignatureStore } = require('../../lib/stores/signatures');
    useSignatureStore.setState({ signatures: [], loadSignatures: mockLoadSignatures });

    const { getByText } = render(<DynamicDetailScreen />);
    fireEvent.press(getByText('ASSIGN TO SIGNATURE'));

    expect(getByText('NO SIGNATURES YET')).toBeTruthy();
    fireEvent.press(getByText('OPEN SIGNATURE SETUP'));

    expect(mockPush).toHaveBeenCalledWith('/setup');
  });

  it('falls back to the dynamic block list from the header when history is unavailable', () => {
    const { getByText } = render(<DynamicDetailScreen />);

    fireEvent.press(getByText('< BACK'));

    expect(mockReplace).toHaveBeenCalledWith('/dynamic');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
