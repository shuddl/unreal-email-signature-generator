import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';

import LoginScreen from '../../app/(auth)/login';

const mockPush = jest.fn();
const mockReplace = jest.fn();

const mockSignInWithPassword = jest.fn();
const mockSignInWithIdToken = jest.fn();
const mockEmitOnboardingEvent = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...args: any[]) => mockSignInWithPassword(...args),
      signInWithIdToken: (...args: any[]) => mockSignInWithIdToken(...args),
    },
  },
}));

jest.mock('../../lib/analytics/onboarding-events', () => {
  const actual = jest.requireActual('../../lib/analytics/onboarding-events');
  return {
    ...actual,
    emitOnboardingEvent: (...args: any[]) => mockEmitOnboardingEvent(...args),
  };
});

jest.mock('expo-apple-authentication', () => {
  const { Text } = require('react-native');
  return {
    AppleAuthenticationButton: ({ onPress }: any) => <Text onPress={onPress}>APPLE SIGN IN</Text>,
    AppleAuthenticationButtonType: { SIGN_IN: 'SIGN_IN' },
    AppleAuthenticationButtonStyle: { BLACK: 'BLACK' },
    AppleAuthenticationScope: { FULL_NAME: 'FULL_NAME', EMAIL: 'EMAIL' },
    signInAsync: jest.fn(),
  };
});

jest.mock('../../components/ui', () => {
  const { Text: RNText, TextInput, View } = require('react-native');
  return {
    Text: ({ children }: any) => <RNText>{children}</RNText>,
    Button: ({ label, onPress, disabled }: any) => (
      <RNText onPress={disabled ? undefined : onPress}>{label}</RNText>
    ),
    StatusBanner: ({ eyebrow, title, body }: any) => (
      <View>
        {eyebrow ? <RNText>{eyebrow}</RNText> : null}
        <RNText>{title}</RNText>
        {body ? <RNText>{body}</RNText> : null}
      </View>
    ),
    Input: ({ label, value, onChangeText, editable = true, ...props }: any) => (
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        {...props}
      />
    ),
    Divider: () => <View />,
  };
});

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates email format before sign-in request', () => {
    const screen = render(<LoginScreen />);

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({ name: 'auth_login_view' });

    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'invalid-email');
    fireEvent.changeText(screen.getByLabelText('PASSWORD'), 'password123');
    fireEvent.press(screen.getByText('SIGN IN'));

    expect(mockSignInWithPassword).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(
      screen.getByText(
        'Double-check your details or use Apple sign-in if this account was created there.'
      )
    ).toBeTruthy();
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_login_failure',
      method: 'password',
      errorCode: 'validation',
    });
  });

  it('normalizes provider auth errors to user-safe copy', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });

    const screen = render(<LoginScreen />);

    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'ada@example.com');
    fireEvent.changeText(screen.getByLabelText('PASSWORD'), 'password123');
    fireEvent.press(screen.getByText('SIGN IN'));

    await waitFor(() => {
      expect(screen.getByText("That email and password don't match our records.")).toBeTruthy();
    });

    expect(screen.queryByText('Invalid login credentials')).toBeNull();
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_login_submit',
      method: 'password',
    });
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_login_failure',
      method: 'password',
      errorCode: 'invalid_credentials',
    });
  });

  it('prevents duplicate sign-in submissions while pending', async () => {
    let resolveSignIn: (value: any) => void = () => undefined;
    const signInPromise = new Promise((resolve) => {
      resolveSignIn = resolve;
    });
    mockSignInWithPassword.mockReturnValue(signInPromise);

    const screen = render(<LoginScreen />);

    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'ada@example.com');
    fireEvent.changeText(screen.getByLabelText('PASSWORD'), 'password123');
    fireEvent.press(screen.getByText('SIGN IN'));

    await waitFor(() => {
      expect(screen.getByText('SIGNING IN...')).toBeTruthy();
    });

    fireEvent.press(screen.getByText('SIGNING IN...'));

    expect(mockSignInWithPassword).toHaveBeenCalledTimes(1);
    expect(
      mockEmitOnboardingEvent.mock.calls.filter(
        (call) => call[0]?.name === 'auth_login_submit' && call[0]?.method === 'password'
      )
    ).toHaveLength(1);

    await act(async () => {
      resolveSignIn({ error: null });
      await signInPromise;
    });

    await waitFor(() => {
      expect(screen.queryByText('SIGNING IN...')).toBeNull();
    });

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_login_success',
      method: 'password',
    });
  });
});
