import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';
import EditDynamicBlockScreen from '../../app/dynamic/edit';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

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
          id: 'db-qr',
          userId: 'u1',
          signatureId: null,
          blockType: 'qr_code',
          config: {
            data: 'https://example.com',
            qrType: 'url',
            size: 200,
            foregroundColor: '#000000',
            backgroundColor: '#FFFFFF',
            errorCorrection: 'M',
          },
          cacheTtl: 300,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        {
          id: 'db-cd',
          userId: 'u1',
          signatureId: null,
          blockType: 'countdown',
          config: {
            targetDate: '2026-06-01T00:00:00Z',
            label: 'Launch',
            expiredText: 'LIVE NOW',
            backgroundColor: '#1E293B',
            textColor: '#FFFFFF',
            accentColor: '#3B82F6',
          },
          cacheTtl: 60,
          createdAt: '2026-01-02T00:00:00Z',
          updatedAt: '2026-01-02T00:00:00Z',
        },
      ],
      isLoading: false,
      updateBlock: jest.fn().mockResolvedValue(undefined),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
  useLocalSearchParams: () => ({ id: 'db-qr' }),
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

describe('Edit Dynamic Block Screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
    jest.requireMock('expo-router').useLocalSearchParams = () => ({ id: 'db-qr' });
  });

  it('renders QR edit form with populated data', () => {
    const { getByDisplayValue } = render(<EditDynamicBlockScreen />);
    expect(getByDisplayValue('https://example.com')).toBeTruthy();
  });

  it('renders save button', () => {
    const { getByText } = render(<EditDynamicBlockScreen />);
    expect(getByText('Save Changes')).toBeTruthy();
  });

  it('renders QR type chips', () => {
    const { getByText } = render(<EditDynamicBlockScreen />);
    expect(getByText('URL')).toBeTruthy();
    expect(getByText('vCard (Contact)')).toBeTruthy();
    expect(getByText('Plain Text')).toBeTruthy();
  });

  it('shows a recoverable route state for a missing block', () => {
    jest.requireMock('expo-router').useLocalSearchParams = () => ({ id: 'nonexistent' });
    const { getByText } = render(<EditDynamicBlockScreen />);
    expect(getByText('Dynamic block not found')).toBeTruthy();

    fireEvent.press(getByText('Back to blocks'));

    expect(mockReplace).toHaveBeenCalledWith('/dynamic');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('renders countdown edit form when block is countdown', () => {
    jest.requireMock('expo-router').useLocalSearchParams = () => ({ id: 'db-cd' });
    const { getByDisplayValue } = render(<EditDynamicBlockScreen />);
    expect(getByDisplayValue('2026-06-01T00:00:00Z')).toBeTruthy();
    expect(getByDisplayValue('Launch')).toBeTruthy();
  });

  it('uses canonical input and save button styling', () => {
    const screen = render(<EditDynamicBlockScreen />);

    const input = screen.getByTestId('dynamic-edit-input-data');
    const saveButton = screen.getByTestId('dynamic-edit-save-button');
    const inputStyle = StyleSheet.flatten(input.props.style);
    const saveIdleStyle = StyleSheet.flatten(saveButton.props.style);

    expect(inputStyle.borderRadius).toBe(0);
    expect(inputStyle.borderColor).toBe(designColors.border);
    expect(saveIdleStyle.backgroundColor).toBe(designColors.fg);
    expect(saveIdleStyle.borderRadius).toBe(0);
    expect(saveIdleStyle.minHeight).toBe(44);

    fireEvent.press(screen.getByTestId('dynamic-edit-qr-type-url'));
  });

  it('falls back to the dynamic block list from the header when history is unavailable', () => {
    const { getByText } = render(<EditDynamicBlockScreen />);

    fireEvent.press(getByText('< Back'));

    expect(mockReplace).toHaveBeenCalledWith('/dynamic');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
