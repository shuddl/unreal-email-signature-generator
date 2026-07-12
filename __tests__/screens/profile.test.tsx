import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
const mockReplace = jest.fn();
const mockSingle = jest.fn();
const mockSelectEq = jest.fn(() => ({ single: mockSingle }));
const mockSelect = jest.fn(() => ({ eq: mockSelectEq }));
const mockUpdateEq = jest.fn().mockResolvedValue({ error: null });
const mockUpdate = jest.fn(() => ({ eq: mockUpdateEq }));
const mockFrom = jest.fn(() => ({
  select: mockSelect,
  update: mockUpdate,
}));
const mockResetPasswordForEmail = jest.fn().mockResolvedValue({});

const mockAuthStoreState: {
  user: { id: string; email: string } | null;
} = {
  user: { id: 'user-1', email: 'founder@emailsiggy.app' },
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: mockFrom,
    auth: {
      resetPasswordForEmail: mockResetPasswordForEmail,
    },
  },
}));

jest.mock('../../lib/stores/auth', () => ({
  useAuthStore: (selector: any) => selector(mockAuthStoreState),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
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

const ProfileScreen = require('../../app/profile/index').default;

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthStoreState.user = { id: 'user-1', email: 'founder@emailsiggy.app' };
    mockSingle.mockResolvedValue({
      data: {
        full_name: 'Email Siggy',
        email: 'founder@emailsiggy.app',
        company: 'Email Siggy',
        title: 'Founder',
        phone: '',
        website: '',
        address: '',
      },
      error: null,
    });
  });

  it('renders a loading state while profile data is fetching', () => {
    mockSingle.mockImplementation(() => new Promise(() => {}));

    const screen = render(<ProfileScreen />);
    expect(screen.getByText('LOADING PROFILE...')).toBeTruthy();
  });

  it('renders a sign-in-required route-level state when no authenticated user exists', () => {
    mockAuthStoreState.user = null;

    const screen = render(<ProfileScreen />);
    expect(screen.getByText('Sign in required')).toBeTruthy();

    fireEvent.press(screen.getByText('GO TO LOGIN'));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
  });

  it('renders a retryable route-level error state when profile loading fails', async () => {
    mockSingle.mockResolvedValue({
      data: null,
      error: { message: 'Load failed' },
    });

    const screen = render(<ProfileScreen />);

    await waitFor(() => expect(screen.getByText('Profile failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('RETRY PROFILE'));

    await waitFor(() => expect(mockSingle).toHaveBeenCalledTimes(2));
  });

  it('renders profile fields after loading succeeds', async () => {
    const screen = render(<ProfileScreen />);

    await waitFor(() =>
      expect(screen.getAllByDisplayValue('Email Siggy').length).toBeGreaterThan(0)
    );
    expect(screen.getByDisplayValue('founder@emailsiggy.app')).toBeTruthy();
    expect(screen.getByText('SAVE CHANGES')).toBeTruthy();
  });

  it('shows inline success feedback after saving profile changes', async () => {
    const screen = render(<ProfileScreen />);

    await waitFor(() => expect(screen.getByText('SAVE CHANGES')).toBeTruthy());
    fireEvent.press(screen.getByText('SAVE CHANGES'));

    await waitFor(() => expect(screen.getByText('Profile updated')).toBeTruthy());
  });

  it('surfaces deletion availability as inline guidance instead of a blocking alert', async () => {
    const screen = render(<ProfileScreen />);

    await waitFor(() => expect(screen.getByText('DELETE ACCOUNT')).toBeTruthy());
    fireEvent.press(screen.getByText('DELETE ACCOUNT'));

    await waitFor(() =>
      expect(screen.getByText('Verified account deletion is not available here yet')).toBeTruthy()
    );
  });
});
