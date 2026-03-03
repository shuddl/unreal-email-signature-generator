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
        eq: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [], error: null }),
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
          allowedColors: { primary: ['#6C63FF', '#FF6B6B'] },
        },
        plan: 'business',
        createdAt: '2026-01-01T00:00:00Z',
      },
      members: [
        {
          id: 'mem-1',
          orgId: 'org-1',
          userId: 'user-1',
          departmentId: 'dept-1',
          role: 'owner',
          email: 'alice@acme.com',
          displayName: 'Alice',
          signatureId: 'sig-1',
          isActive: true,
          joinedAt: '2026-01-15T00:00:00Z',
        },
        {
          id: 'mem-2',
          orgId: 'org-1',
          userId: 'user-2',
          departmentId: 'dept-1',
          role: 'member',
          email: 'bob@acme.com',
          displayName: 'Bob',
          signatureId: null,
          isActive: true,
          joinedAt: '2026-02-01T00:00:00Z',
        },
      ],
      departments: [
        {
          id: 'dept-1',
          orgId: 'org-1',
          name: 'Engineering',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      compliance: {
        totalMembers: 2,
        activeMembers: 2,
        adoptionRate: 50,
        staleSignatures: 0,
        missingSignatures: 1,
      },
      isLoading: false,
      error: null,
      loadOrg: jest.fn().mockResolvedValue(undefined),
      loadMembers: jest.fn().mockResolvedValue(undefined),
      loadDepartments: jest.fn().mockResolvedValue(undefined),
      removeMember: jest.fn().mockResolvedValue(undefined),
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

import OrgCommandCenterScreen from '../../app/org/index';

describe('OrgCommandCenterScreen', () => {
  it('renders the org name in the header', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('Acme Corp')).toBeTruthy();
  });

  it('renders compliance stat cards', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('2')).toBeTruthy(); // totalMembers
    expect(getByText('50%')).toBeTruthy(); // adoptionRate
    expect(getByText('1')).toBeTruthy(); // missingSignatures
  });

  it('renders department chips', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('Departments')).toBeTruthy();
    expect(getByText(/Engineering/)).toBeTruthy();
  });

  it('renders member list', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('Alice')).toBeTruthy();
    expect(getByText('Bob')).toBeTruthy();
    expect(getByText('Owner')).toBeTruthy();
    expect(getByText('Member')).toBeTruthy();
  });

  it('renders brand kit status', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('Brand Kit')).toBeTruthy();
    expect(getByText(/2 required blocks/)).toBeTruthy();
    expect(getByText('Edit Brand Kit')).toBeTruthy();
  });

  it('renders members count in section title', () => {
    const { getByText } = render(<OrgCommandCenterScreen />);
    expect(getByText('Members (2)')).toBeTruthy();
  });
});
