import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

const mockNavigate = jest.fn();
let mockAuthState = { isAuthenticated: true };

const tabState = {
  index: 0,
  routes: [
    { key: 'work', name: 'work/index' },
    { key: 'create', name: 'create/index' },
    { key: 'command', name: 'command/index' },
    { key: 'config', name: 'config/index' },
    { key: 'signatures', name: 'signatures/index' },
    { key: 'analytics', name: 'analytics/index' },
    { key: 'agent', name: 'agent/index' },
  ],
};

jest.mock('../../lib/stores/auth', () => ({
  useAuthStore: (selector: (state: typeof mockAuthState) => unknown) => selector(mockAuthState),
}));

jest.mock('expo-router', () => {
  const { Text, View } = require('react-native');
  const Tabs = ({ tabBar, children }: any) => (
    <View>
      {children}
      {tabBar({
        state: tabState,
        navigation: { navigate: mockNavigate },
      })}
    </View>
  );

  const TabsScreen = function TabsScreen({ name }: { name: string }) {
    return <Text>{`screen:${name}`}</Text>;
  };

  const MockRedirect = function MockRedirect({ href }: { href: string }) {
    return <Text>{`redirect:${href}`}</Text>;
  };

  Tabs.Screen = TabsScreen;

  return {
    Tabs,
    Redirect: MockRedirect,
  };
});

const TabsLayout = require('../../app/(tabs)/_layout').default;

describe('TabsLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState = { isAuthenticated: true };
  });

  it('uses the concrete index route names for the four primary tabs', () => {
    const screen = render(<TabsLayout />);

    expect(screen.getByText('screen:work/index')).toBeTruthy();
    expect(screen.getByText('screen:create/index')).toBeTruthy();
    expect(screen.getByText('screen:command/index')).toBeTruthy();
    expect(screen.getByText('screen:config/index')).toBeTruthy();
  });

  it('renders only the four primary tab labels in the custom tab bar', () => {
    const screen = render(<TabsLayout />);

    expect(screen.getByText('WORK')).toBeTruthy();
    expect(screen.getByText('CREATE')).toBeTruthy();
    expect(screen.getByText('COMMAND')).toBeTruthy();
    expect(screen.getByText('CONFIG')).toBeTruthy();
    expect(screen.queryByText('SIGNATURES/INDEX')).toBeNull();
    expect(screen.queryByText('ANALYTICS/INDEX')).toBeNull();
    expect(screen.queryByText('AGENT/INDEX')).toBeNull();
  });

  it('navigates to the concrete tab route when an unfocused primary tab is pressed', () => {
    const screen = render(<TabsLayout />);

    fireEvent.press(screen.getByText('CREATE'));

    expect(mockNavigate).toHaveBeenCalledWith('create/index');
  });

  it('redirects unauthenticated users to login', () => {
    mockAuthState = { isAuthenticated: false };
    const screen = render(<TabsLayout />);

    expect(screen.getByText('redirect:/(auth)/login')).toBeTruthy();
  });
});
