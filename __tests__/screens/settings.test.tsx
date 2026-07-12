import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockSignOut = jest.fn().mockResolvedValue({});

const mockSingle = jest.fn();
const mockEq = jest.fn(() => ({ single: mockSingle }));
const mockSelect = jest.fn(() => ({ eq: mockEq }));

const mockUpdateEq = jest.fn().mockResolvedValue({ error: null });
const mockUpdate = jest.fn(() => ({ eq: mockUpdateEq }));

const mockFrom = jest.fn(() => ({
  select: mockSelect,
  update: mockUpdate,
}));

const mockAuthStoreState: {
  user: { id: string; email: string } | null;
} = {
  user: { id: 'user-1', email: 'founder@emailsiggy.app' },
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: mockFrom,
    auth: {
      signOut: mockSignOut,
    },
  },
}));

jest.mock('../../lib/stores/auth', () => ({
  useAuthStore: (selector: any) => selector(mockAuthStoreState),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('expo-constants', () => ({
  expoConfig: { version: '1.2.3' },
}));

const SettingsScreen = require('../../app/(tabs)/settings/index').default;

describe('SettingsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthStoreState.user = { id: 'user-1', email: 'founder@emailsiggy.app' };
    mockSingle.mockResolvedValue({
      data: {
        notification_preferences: {
          notifications: true,
          weekly_digest: false,
        },
      },
      error: null,
    });
  });

  it('renders a sign-in-required route state when no authenticated user exists', () => {
    mockAuthStoreState.user = null;

    const screen = render(<SettingsScreen />);

    expect(screen.getByText('Sign in required')).toBeTruthy();
    fireEvent.press(screen.getByText('GO TO LOGIN'));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
  });

  it('renders a loading state while notification preferences are fetching', () => {
    mockSingle.mockImplementation(() => new Promise(() => {}));

    const screen = render(<SettingsScreen />);

    expect(screen.getByText('LOADING SETTINGS...')).toBeTruthy();
  });

  it('loads saved notification preferences from the profile row', async () => {
    const screen = render(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText('SETTINGS')).toBeTruthy());

    expect(screen.getByText('WORKSPACE PROFILE')).toBeTruthy();
    expect(screen.getByText('PREFERENCES')).toBeTruthy();
    expect(screen.getByText('WORKSPACE SURFACES')).toBeTruthy();

    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(2);
    expect(switches[0].props.accessibilityState.checked).toBe(true);
    expect(switches[1].props.accessibilityState.checked).toBe(false);
  });

  it('persists updated weekly digest preference and shows inline success feedback', async () => {
    const screen = render(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText('SETTINGS')).toBeTruthy());

    const weeklyDigestSwitch = screen.getAllByRole('switch')[1];
    fireEvent.press(weeklyDigestSwitch);

    await waitFor(() =>
      expect(mockUpdate).toHaveBeenCalledWith({
        notification_preferences: {
          notifications: true,
          weekly_digest: true,
        },
      })
    );

    expect(screen.getByText('Preferences updated')).toBeTruthy();
  });

  it('shows a retryable route-level state when settings fail to load', async () => {
    mockSingle.mockResolvedValue({
      data: null,
      error: { message: 'Load failed' },
    });

    const screen = render(<SettingsScreen />);

    await waitFor(() => expect(screen.getByText('Settings failed to load')).toBeTruthy());
    fireEvent.press(screen.getByText('RETRY SETTINGS'));

    await waitFor(() => expect(mockSingle).toHaveBeenCalledTimes(2));
  });
});
