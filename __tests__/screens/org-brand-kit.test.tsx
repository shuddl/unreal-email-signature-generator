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
  it('renders the header with Brand Kit title', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('Brand Kit')).toBeTruthy();
  });

  it('renders required and prohibited block sections', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('Required Blocks')).toBeTruthy();
    expect(getByText('Prohibited Blocks')).toBeTruthy();
  });

  it('renders toggle switches for banner approval and custom CTA', () => {
    const { getByText, getAllByRole } = render(<BrandKitScreen />);
    expect(getByText('Banner Approval Required')).toBeTruthy();
    expect(getByText('Allow Custom CTAs')).toBeTruthy();
    const switches = getAllByRole('switch');
    expect(switches.length).toBe(2);
  });

  it('renders Save Brand Kit button', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('Save Brand Kit')).toBeTruthy();
  });

  it('renders color and font input sections', () => {
    const { getByText } = render(<BrandKitScreen />);
    expect(getByText('Primary Colors')).toBeTruthy();
    expect(getByText('Allowed Fonts')).toBeTruthy();
  });
});
