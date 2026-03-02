import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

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
  useRouter: () => ({ back: jest.fn() }),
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

import EditDynamicBlockScreen from '../../app/dynamic/edit';

describe('Edit Dynamic Block Screen', () => {
  beforeEach(() => {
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

  it('shows not found for missing block', () => {
    jest.requireMock('expo-router').useLocalSearchParams = () => ({ id: 'nonexistent' });
    const { getByText } = render(<EditDynamicBlockScreen />);
    expect(getByText('Not Found')).toBeTruthy();
  });

  it('renders countdown edit form when block is countdown', () => {
    jest.requireMock('expo-router').useLocalSearchParams = () => ({ id: 'db-cd' });
    const { getByDisplayValue } = render(<EditDynamicBlockScreen />);
    expect(getByDisplayValue('2026-06-01T00:00:00Z')).toBeTruthy();
    expect(getByDisplayValue('Launch')).toBeTruthy();
  });
});
