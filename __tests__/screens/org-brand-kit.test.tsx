import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/organization', () => {
  const { create } = require('zustand');
  return {
    useOrganizationStore: create(() => ({
      org: {
        id: 'org-1',
        name: 'Acme Corp',
        slug: 'acme-corp',
        logoUrl: null,
        brandKit: {
          requiredBlocks: ['logo', 'disclaimer'],
          allowedColors: { primary: ['#6C63FF'] },
          allowedFonts: ['Arial', 'Helvetica'],
          bannerApprovalRequired: true,
          customCtaAllowed: false,
        },
        plan: 'business',
        createdAt: '2026-01-01T00:00:00Z',
      },
      updateBrandKit: jest.fn().mockResolvedValue(undefined),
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

import BrandKitScreen from '../../app/org/brand-kit';

describe('BrandKitScreen', () => {
  it('renders the header with BRAND KIT title', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('BRAND KIT')).toBeTruthy();
  });

  it('renders BRAND COLORS section label', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('BRAND COLORS')).toBeTruthy();
  });

  it('renders FONTS section label', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('FONTS')).toBeTruthy();
  });

  it('renders Save Brand Kit button', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('SAVE BRAND KIT')).toBeTruthy();
  });

  it('renders font names from brandKit as list items (uppercased)', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('ARIAL')).toBeTruthy();
    expect(getByText('HELVETICA')).toBeTruthy();
  });

  it('renders color swatches for each hex value in allowedColors.primary', () => {
    const { getAllByLabelText } = render(<BrandKitScreen />);
    const swatches = getAllByLabelText(/Brand color:/);
    expect(swatches.length).toBe(1);
    expect(swatches[0].props.accessibilityLabel).toBe('Brand color: #6C63FF');
  });

  it('renders input fields for colors and fonts', () => {
    const { getByLabelText } = render(<BrandKitScreen />);
    expect(getByLabelText('Primary brand colors')).toBeTruthy();
    expect(getByLabelText('Allowed fonts')).toBeTruthy();
  });

  it('renders ADD COLOR button', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('ADD COLOR')).toBeTruthy();
  });
});
