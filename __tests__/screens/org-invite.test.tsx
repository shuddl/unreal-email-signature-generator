import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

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
      departments: [
        { id: 'dept-1', orgId: 'org-1', name: 'Engineering', createdAt: '2026-01-01T00:00:00Z' },
        { id: 'dept-2', orgId: 'org-1', name: 'Marketing', createdAt: '2026-01-01T00:00:00Z' },
      ],
      inviteMember: jest.fn().mockResolvedValue('mem-new'),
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

import InviteMemberScreen from '../../app/org/invite';

describe('InviteMemberScreen', () => {
  it('renders the header with Invite Member title', () => {
    const { getByText } = render(<InviteMemberScreen />);
    expect(getByText(/invite member/i)).toBeTruthy();
  });

  it('renders role selection chips', () => {
    const { getByText } = render(<InviteMemberScreen />);
    expect(getByText(/org admin/i)).toBeTruthy();
    expect(getByText(/dept admin/i)).toBeTruthy();
    expect(getByText(/^member$/i)).toBeTruthy();
  });

  it('renders department chips when departments exist', () => {
    const { getByText } = render(<InviteMemberScreen />);
    expect(getByText(/engineering/i)).toBeTruthy();
    expect(getByText(/marketing/i)).toBeTruthy();
    expect(getByText(/none/i)).toBeTruthy();
  });

  it('renders Send Invite button', () => {
    const { getByText } = render(<InviteMemberScreen />);
    expect(getByText(/send invite/i)).toBeTruthy();
  });

  it('shows an uppercase error when inviteMember fails', async () => {
    const inviteMember = jest.fn().mockRejectedValue(new Error('invite failed'));
    const { useOrganizationStore } = require('../../lib/stores/organization');
    useOrganizationStore.setState({ inviteMember });

    const { getByPlaceholderText, getByText } = render(<InviteMemberScreen />);
    fireEvent.changeText(getByPlaceholderText('colleague@company.com'), 'ada@example.com');
    fireEvent.press(getByText(/send invite/i));

    await waitFor(() => {
      expect(inviteMember).toHaveBeenCalledWith({
        email: 'ada@example.com',
        role: 'member',
        departmentId: undefined,
      });
      expect(getByText('INVITE FAILED')).toBeTruthy();
    });
  });
});
