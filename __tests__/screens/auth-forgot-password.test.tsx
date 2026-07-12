import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import ForgotPasswordScreen from '../../app/(auth)/forgot-password';

const mockReplace = jest.fn();
const mockResetPasswordForEmail = jest.fn();
const mockEmitOnboardingEvent = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: (...args: any[]) => mockResetPasswordForEmail(...args),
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

describe('ForgotPasswordScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates email format before reset request', () => {
    const screen = render(<ForgotPasswordScreen />);

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({ name: 'auth_forgot_password_view' });

    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'not-an-email');
    fireEvent.press(screen.getByText('SEND RESET LINK'));

    expect(mockResetPasswordForEmail).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(
      screen.getByText('Use the same email you signed up with, then request a new reset link.')
    ).toBeTruthy();
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_forgot_password_failure',
      method: 'password',
      errorCode: 'validation',
    });
  });

  it('shows loading state and success message for valid reset request', async () => {
    let resolveReset: (value: any) => void = () => undefined;
    const resetPromise = new Promise((resolve) => {
      resolveReset = resolve;
    });
    mockResetPasswordForEmail.mockReturnValue(resetPromise);

    const screen = render(<ForgotPasswordScreen />);

    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'ada@example.com');
    fireEvent.press(screen.getByText('SEND RESET LINK'));

    await waitFor(() => {
      expect(screen.getByText('SENDING LINK...')).toBeTruthy();
    });

    fireEvent.press(screen.getByText('SENDING LINK...'));
    expect(mockResetPasswordForEmail).toHaveBeenCalledTimes(1);

    resolveReset({ error: null });

    await waitFor(() => {
      expect(screen.getByText('Check your inbox')).toBeTruthy();
    });
    expect(
      screen.getByText(
        'We sent a reset link to ada@example.com. Open it there, then come back and sign in.'
      )
    ).toBeTruthy();

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_forgot_password_success',
      method: 'password',
    });
  });
});
