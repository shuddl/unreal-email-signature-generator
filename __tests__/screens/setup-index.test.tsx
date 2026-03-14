import React from 'react';
import { render } from '@testing-library/react-native';
import SetupLayout from '../../app/setup/_layout';

let mockAuthState = { isAuthenticated: false, isLoading: false };
const mockEmitOnboardingEvent = jest.fn();

jest.mock('../../lib/stores/auth', () => ({
  useAuthStore: (selector: (state: any) => unknown) => selector(mockAuthState),
}));

jest.mock('../../lib/analytics/onboarding-events', () => ({
  emitOnboardingEvent: (...args: any[]) => mockEmitOnboardingEvent(...args),
}));

jest.mock('expo-router', () => ({
  ...(() => {
    const { Text } = require('react-native');
    return {
      Stack: Object.assign(
        ({ children }: { children?: React.ReactNode }) => <>{children}</>,
        {
          Screen: ({ name }: { name: string }) => <Text>screen:{name}</Text>,
        }
      ),
      Redirect: ({ href }: { href: string }) => <Text>redirect:{href}</Text>,
    };
  })(),
}));

describe('SetupLayout auth guard', () => {
  beforeEach(() => {
    mockAuthState = { isAuthenticated: false, isLoading: false };
  });

  it('redirects unauthenticated users to login', () => {
    mockAuthState = { isAuthenticated: false, isLoading: false };
    const { getByText, queryByText } = render(<SetupLayout />);

    expect(getByText('redirect:/(auth)/login')).toBeTruthy();
    expect(queryByText('screen:index')).toBeNull();
    expect(queryByText('screen:review')).toBeNull();
  });

  it('does not redirect during auth hydration', () => {
    mockAuthState = { isAuthenticated: false, isLoading: true };
    const { queryByText } = render(<SetupLayout />);

    expect(queryByText('redirect:/(auth)/login')).toBeNull();
  });

  it('renders setup stack for authenticated users', () => {
    mockAuthState = { isAuthenticated: true, isLoading: false };
    const { getByText, queryByText } = render(<SetupLayout />);

    expect(queryByText('redirect:/(auth)/login')).toBeNull();
    expect(getByText('screen:index')).toBeTruthy();
    expect(getByText('screen:review')).toBeTruthy();
  });
});
