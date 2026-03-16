import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import SignupScreen from '../../app/(auth)/signup';

const mockPush = jest.fn();
const mockReplace = jest.fn();

const mockSignUp = jest.fn();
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
      signUp: (...args: any[]) => mockSignUp(...args),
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

describe('SignupScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('blocks submit when password confirmation does not match', () => {
    const screen = render(<SignupScreen />);

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({ name: 'auth_signup_view' });

    fireEvent.changeText(screen.getByLabelText('FULL NAME'), 'Ada Lovelace');
    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'ada@example.com');
    fireEvent.changeText(screen.getByLabelText('PASSWORD'), 'password123');
    fireEvent.changeText(screen.getByLabelText('CONFIRM PASSWORD'), 'password999');
    fireEvent.press(screen.getByText('CREATE ACCOUNT'));

    expect(mockSignUp).not.toHaveBeenCalled();
    expect(screen.getByText('Passwords do not match.')).toBeTruthy();
    expect(
      screen.getByText(
        'Update the form and try again. We only ask for the fields needed to create your account.'
      )
    ).toBeTruthy();
    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_signup_failure',
      method: 'password',
      errorCode: 'validation',
    });
  });

  it('shows loading state and prevents duplicate submissions while creating account', async () => {
    let resolveSignUp: (value: any) => void = () => undefined;
    const signUpPromise = new Promise((resolve) => {
      resolveSignUp = resolve;
    });
    mockSignUp.mockReturnValue(signUpPromise);

    const screen = render(<SignupScreen />);

    fireEvent.changeText(screen.getByLabelText('FULL NAME'), 'Ada Lovelace');
    fireEvent.changeText(screen.getByLabelText('EMAIL'), 'ada@example.com');
    fireEvent.changeText(screen.getByLabelText('PASSWORD'), 'password123');
    fireEvent.changeText(screen.getByLabelText('CONFIRM PASSWORD'), 'password123');
    fireEvent.press(screen.getByText('CREATE ACCOUNT'));

    await waitFor(() => {
      expect(screen.getByText('CREATING ACCOUNT...')).toBeTruthy();
    });

    fireEvent.press(screen.getByText('CREATING ACCOUNT...'));
    expect(mockSignUp).toHaveBeenCalledTimes(1);

    resolveSignUp({ error: null });

    await waitFor(() => {
      expect(screen.getByText('DONE.')).toBeTruthy();
    });
    expect(screen.getByText('Confirm your email')).toBeTruthy();

    expect(mockEmitOnboardingEvent).toHaveBeenCalledWith({
      name: 'auth_signup_success',
      method: 'password',
    });
  });
});
